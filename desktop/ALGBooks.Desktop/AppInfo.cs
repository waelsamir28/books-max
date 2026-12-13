using System.Reflection;

namespace ALGBooks.Desktop;

public static class AppInfo
{
    public const string Name = "ALG - BOOKS";
    public const string DisplayName = "ALG - BOOKS";
    public const string Tagline = "نظام إدارة المكتبة والمطبعة";
    public const string Developer = "م/ وائل الجمال";
    public const string Phone = "01222355769";
    public const string GitHubRepo = "waelsamir28/books-max";
    public const string GitHubOwner = "waelsamir28";
    public const string GitHubRepoName = "books-max";
    public const string ReleasesUrl = "https://github.com/waelsamir28/books-max/releases";
    public const string ReleasesApiLatest = "https://api.github.com/repos/waelsamir28/books-max/releases/latest";
    public const string SetupAssetName = "ALG-BOOKS-Setup.exe";
    public const string ChecksumsAssetName = "SHA256SUMS.txt";

    public static string Version
    {
        get
        {
            var asm = typeof(AppInfo).Assembly;
            var info = asm.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion;
            if (!string.IsNullOrWhiteSpace(info))
            {
                // InformationalVersion may include +commitsha; trim it
                var plus = info.IndexOf('+');
                return plus >= 0 ? info[..plus] : info;
            }
            return asm.GetName().Version?.ToString(3) ?? "1.0.0";
        }
    }
}
