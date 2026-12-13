using System.Diagnostics;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text.Json;
using System.Windows.Forms;

namespace ALGBooks.Desktop;

public sealed class UpdateInfo
{
    public required string CurrentVersion { get; init; }
    public required string LatestVersion { get; init; }
    public required string TagName { get; init; }
    public required string ReleaseName { get; init; }
    public required string Body { get; init; }
    public required string HtmlUrl { get; init; }
    public required string DownloadUrl { get; init; }
    public required long DownloadSize { get; init; }
    public string? Sha256 { get; init; }
    public bool UpdateAvailable { get; init; }
}

public sealed class UpdateService
{
    private static readonly HttpClient Http = CreateClient();

    private static HttpClient CreateClient()
    {
        var c = new HttpClient();
        c.DefaultRequestHeaders.UserAgent.Add(new ProductInfoHeaderValue("ALG-BOOKS-Updater", AppInfo.Version));
        c.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("application/vnd.github+json"));
        c.Timeout = TimeSpan.FromSeconds(20);
        return c;
    }

    public async Task<UpdateInfo?> CheckForUpdatesAsync(CancellationToken cancellationToken = default)
    {
        using var req = new HttpRequestMessage(HttpMethod.Get, AppInfo.ReleasesApiLatest);
        using var res = await Http.SendAsync(req, cancellationToken);
        if (!res.IsSuccessStatusCode) return null;

        await using var stream = await res.Content.ReadAsStreamAsync(cancellationToken);
        using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);
        var root = doc.RootElement;

        var tagName = root.GetProperty("tag_name").GetString() ?? "";
        var latestVersion = NormalizeVersion(tagName);
        var currentVersion = NormalizeVersion(AppInfo.Version);
        var releaseName = root.TryGetProperty("name", out var n) ? (n.GetString() ?? tagName) : tagName;
        var body = root.TryGetProperty("body", out var b) ? (b.GetString() ?? "") : "";
        var htmlUrl = root.TryGetProperty("html_url", out var h) ? (h.GetString() ?? AppInfo.ReleasesUrl) : AppInfo.ReleasesUrl;

        string downloadUrl = "";
        long downloadSize = 0;
        string? sha256 = null;
        string? checksumUrl = null;

        if (root.TryGetProperty("assets", out var assets) && assets.ValueKind == JsonValueKind.Array)
        {
            foreach (var asset in assets.EnumerateArray())
            {
                var name = asset.TryGetProperty("name", out var an) ? (an.GetString() ?? "") : "";
                var url = asset.TryGetProperty("browser_download_url", out var au) ? (au.GetString() ?? "") : "";
                var size = asset.TryGetProperty("size", out var sz) && sz.TryGetInt64(out var s) ? s : 0;

                if (string.Equals(name, AppInfo.SetupAssetName, StringComparison.OrdinalIgnoreCase))
                {
                    downloadUrl = url;
                    downloadSize = size;
                }
                else if (string.Equals(name, AppInfo.ChecksumsAssetName, StringComparison.OrdinalIgnoreCase))
                {
                    checksumUrl = url;
                }
            }
        }

        if (!string.IsNullOrWhiteSpace(checksumUrl))
        {
            sha256 = await TryFetchSha256Async(checksumUrl, AppInfo.SetupAssetName, cancellationToken);
        }

        var updateAvailable = IsNewer(latestVersion, currentVersion) && !string.IsNullOrWhiteSpace(downloadUrl);

        return new UpdateInfo
        {
            CurrentVersion = currentVersion,
            LatestVersion = latestVersion,
            TagName = tagName,
            ReleaseName = releaseName,
            Body = body,
            HtmlUrl = htmlUrl,
            DownloadUrl = downloadUrl,
            DownloadSize = downloadSize,
            Sha256 = sha256,
            UpdateAvailable = updateAvailable,
        };
    }

    public async Task<string> DownloadUpdateAsync(
        UpdateInfo info,
        IProgress<int>? progress = null,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(info.DownloadUrl))
            throw new InvalidOperationException("رابط التحميل غير متوفر في الإصدار.");

        var tempDir = Path.Combine(Path.GetTempPath(), "ALG-BOOKS-Update");
        Directory.CreateDirectory(tempDir);
        var target = Path.Combine(tempDir, AppInfo.SetupAssetName);

        using var res = await Http.GetAsync(info.DownloadUrl, HttpCompletionOption.ResponseHeadersRead, cancellationToken);
        res.EnsureSuccessStatusCode();

        var total = res.Content.Headers.ContentLength ?? info.DownloadSize;
        await using var source = await res.Content.ReadAsStreamAsync(cancellationToken);
        await using var dest = new FileStream(target, FileMode.Create, FileAccess.Write, FileShare.None);

        var buffer = new byte[81920];
        long readTotal = 0;
        int read;
        while ((read = await source.ReadAsync(buffer, cancellationToken)) > 0)
        {
            await dest.WriteAsync(buffer.AsMemory(0, read), cancellationToken);
            readTotal += read;
            if (total > 0)
            {
                var pct = (int)Math.Clamp(readTotal * 100 / total, 0, 100);
                progress?.Report(pct);
            }
        }

        dest.Close();

        if (!string.IsNullOrWhiteSpace(info.Sha256))
        {
            var actual = ComputeSha256(target);
            if (!string.Equals(actual, info.Sha256, StringComparison.OrdinalIgnoreCase))
            {
                try { File.Delete(target); } catch { }
                throw new InvalidOperationException(
                    "فشل التحقق من سلامة الملف (SHA-256).\n" +
                    $"المتوقع: {info.Sha256}\n" +
                    $"الفعلي: {actual}\n\n" +
                    "تم إلغاء التثبيت لحماية جهازك.");
            }
        }

        return target;
    }

    public static void LaunchInstallerAndExit(string installerPath)
    {
        var psi = new ProcessStartInfo
        {
            FileName = installerPath,
            UseShellExecute = true,
            WorkingDirectory = Path.GetDirectoryName(installerPath) ?? Path.GetTempPath(),
        };
        Process.Start(psi);
        Application.Exit();
    }

    public static void OpenReleasesPage()
    {
        try
        {
            Process.Start(new ProcessStartInfo
            {
                FileName = AppInfo.ReleasesUrl,
                UseShellExecute = true,
            });
        }
        catch { /* ignore */ }
    }

    private static async Task<string?> TryFetchSha256Async(string checksumUrl, string assetName, CancellationToken cancellationToken)
    {
        try
        {
            using var res = await Http.GetAsync(checksumUrl, cancellationToken);
            if (!res.IsSuccessStatusCode) return null;
            var text = await res.Content.ReadAsStringAsync(cancellationToken);
            foreach (var raw in text.Split('\n'))
            {
                var line = raw.Trim();
                if (string.IsNullOrEmpty(line)) continue;
                // Format: "<hash>  <filename>" or "<hash> *<filename>"
                var parts = line.Split(new[] { ' ', '\t', '*' }, StringSplitOptions.RemoveEmptyEntries);
                if (parts.Length >= 2)
                {
                    var hash = parts[0].Trim();
                    var name = parts[^1].Trim();
                    if (name.Equals(assetName, StringComparison.OrdinalIgnoreCase) && hash.Length >= 64)
                        return hash.ToLowerInvariant();
                }
            }
        }
        catch { /* checksum is optional */ }
        return null;
    }

    private static string ComputeSha256(string path)
    {
        using var sha = SHA256.Create();
        using var fs = File.OpenRead(path);
        var hash = sha.ComputeHash(fs);
        return Convert.ToHexString(hash).ToLowerInvariant();
    }

    private static string NormalizeVersion(string v)
    {
        v = (v ?? "").Trim();
        if (v.StartsWith('v') || v.StartsWith('V')) v = v[1..];
        var dash = v.IndexOf('-');
        if (dash >= 0) v = v[..dash];
        var plus = v.IndexOf('+');
        if (plus >= 0) v = v[..plus];
        return v;
    }

    private static bool IsNewer(string candidate, string current)
    {
        if (Version.TryParse(candidate, out var c) && Version.TryParse(current, out var cur))
            return c > cur;
        return !string.Equals(candidate, current, StringComparison.OrdinalIgnoreCase);
    }
}
