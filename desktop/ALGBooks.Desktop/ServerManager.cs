using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using System.Text;

namespace ALGBooks.Desktop;

public sealed class ServerManager : IDisposable
{
    private Process? _process;
    private readonly string _baseDir;
    private readonly string _logPath;

    public int Port { get; private set; }
    public string Url => $"http://127.0.0.1:{Port}";
    public string LogPath => _logPath;
    public bool IsRunning => _process is { HasExited: false };

    public ServerManager()
    {
        _baseDir = AppContext.BaseDirectory;
        var appData = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "ALG-BOOKS");
        var logsDir = Path.Combine(appData, "logs");
        Directory.CreateDirectory(logsDir);
        _logPath = Path.Combine(logsDir, $"server-{DateTime.Now:yyyyMMdd-HHmmss}.log");
    }

    public async Task StartAsync(CancellationToken cancellationToken = default)
    {
        Port = FindFreePort();

        var nodePath = ResolveNodePath();
        var serverScript = ResolveServerScript();
        var appDir = Path.GetDirectoryName(serverScript)!;

        if (!File.Exists(nodePath))
            throw new FileNotFoundException($"لم يتم العثور على Node.js المضمّن.\nالمسار المتوقع: {nodePath}", nodePath);

        if (!File.Exists(serverScript))
            throw new FileNotFoundException($"لم يتم العثور على ملف تشغيل الخادم (server.js).\nالمسار المتوقع: {serverScript}", serverScript);

        var psi = new ProcessStartInfo
        {
            FileName = nodePath,
            Arguments = $"\"{serverScript}\"",
            WorkingDirectory = appDir,
            UseShellExecute = false,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            CreateNoWindow = true,
            StandardOutputEncoding = Encoding.UTF8,
            StandardErrorEncoding = Encoding.UTF8,
        };

        // Base environment
        psi.Environment["PORT"] = Port.ToString();
        psi.Environment["HOSTNAME"] = "127.0.0.1";
        psi.Environment["NODE_ENV"] = "production";

        // Writable data dir (Program Files is not writable for normal users)
        var appData = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "ALG-BOOKS");
        var dataDir = Path.Combine(appData, "data");
        Directory.CreateDirectory(Path.Combine(dataDir, "pdfs"));
        Directory.CreateDirectory(Path.Combine(dataDir, "backups"));
        psi.Environment["ALG_DATA_DIR"] = dataDir;

        // Load config (install dir first, then user-writable LOCALAPPDATA override, then app dir)
        // (config.env can override ALG_DATA_DIR / DATABASE_URL / PORT etc. if needed)
        LoadEnvFile(Path.Combine(_baseDir, "config.env"), psi);
        LoadEnvFile(Path.Combine(appData, "config.env"), psi); // user-writable override
        LoadEnvFile(Path.Combine(appDir, ".env"), psi);
        LoadEnvFile(Path.Combine(appDir, ".env.local"), psi);

        // Final resolved data dir (in case config.env overrode it)
        var resolvedData = psi.Environment.TryGetValue("ALG_DATA_DIR", out var d) && !string.IsNullOrWhiteSpace(d)
            ? d : dataDir;
        Directory.CreateDirectory(Path.Combine(resolvedData, "pdfs"));
        Directory.CreateDirectory(Path.Combine(resolvedData, "backups"));

        _process = new Process { StartInfo = psi, EnableRaisingEvents = true };
        var logLock = new object();

        void WriteLog(string prefix, string? line)
        {
            if (line == null) return;
            try
            {
                lock (logLock)
                {
                    File.AppendAllText(_logPath, $"[{DateTime.Now:HH:mm:ss}] {prefix}{line}{Environment.NewLine}", Encoding.UTF8);
                }
            }
            catch { /* logging must never crash the app */ }
        }

        _process.OutputDataReceived += (_, e) => WriteLog("", e.Data);
        _process.ErrorDataReceived += (_, e) => WriteLog("ERR: ", e.Data);

        if (!_process.Start())
            throw new InvalidOperationException("تعذّر تشغيل خادم ALG - BOOKS.");

        _process.BeginOutputReadLine();
        _process.BeginErrorReadLine();

        await WaitForReadyAsync(_process, cancellationToken);
    }

    private string ResolveNodePath()
    {
        // 1. Bundled node
        var bundled = Path.Combine(_baseDir, "node", "node.exe");
        if (File.Exists(bundled)) return bundled;

        // 2. Node next to exe
        var beside = Path.Combine(_baseDir, "node.exe");
        if (File.Exists(beside)) return beside;

        // 3. System node (dev fallback)
        return "node";
    }

    private string ResolveServerScript()
    {
        // 1. Bundled standalone app
        var bundled = Path.Combine(_baseDir, "app", "server.js");
        if (File.Exists(bundled)) return bundled;

        // 2. Dev layout: ../.next/standalone/server.js relative to desktop project
        var dev = Path.GetFullPath(Path.Combine(_baseDir, "..", "..", "..", "..", ".next", "standalone", "server.js"));
        if (File.Exists(dev)) return dev;

        // 3. Current working dir
        var cwd = Path.Combine(Environment.CurrentDirectory, ".next", "standalone", "server.js");
        if (File.Exists(cwd)) return cwd;

        return bundled; // will trigger the FileNotFoundException with a clear path
    }

    private static void LoadEnvFile(string path, ProcessStartInfo psi)
    {
        if (!File.Exists(path)) return;
        foreach (var rawLine in File.ReadAllLines(path))
        {
            var line = rawLine.Trim();
            if (string.IsNullOrEmpty(line) || line.StartsWith('#')) continue;
            var idx = line.IndexOf('=');
            if (idx <= 0) continue;
            var key = line[..idx].Trim();
            var value = line[(idx + 1)..].Trim();
            // Strip optional surrounding quotes
            if (value.Length >= 2 &&
                ((value.StartsWith('"') && value.EndsWith('"')) ||
                 (value.StartsWith('\'') && value.EndsWith('\''))))
            {
                value = value[1..^1];
            }
            if (!string.IsNullOrWhiteSpace(key))
                psi.Environment[key] = value;
        }
    }

    private async Task WaitForReadyAsync(Process process, CancellationToken cancellationToken)
    {
        var deadline = DateTime.UtcNow.AddSeconds(60);
        using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(2) };

        while (DateTime.UtcNow < deadline)
        {
            cancellationToken.ThrowIfCancellationRequested();

            if (process.HasExited)
            {
                var tail = ReadLogTail(40);
                throw new InvalidOperationException(
                    $"توقّف خادم ALG - BOOKS بشكل غير متوقع (exit code: {process.ExitCode}).\n\n" +
                    $"تأكّد من إعداد قاعدة البيانات في ملف config.env (DATABASE_URL).\n\n" +
                    $"آخر سطور السجل:\n{tail}");
            }

            try
            {
                using var res = await http.GetAsync($"{Url}/api/health", cancellationToken);
                // Any HTTP response means the server is up
                if ((int)res.StatusCode > 0) return;
            }
            catch
            {
                // not ready yet
            }

            try
            {
                using var res = await http.GetAsync(Url, cancellationToken);
                if ((int)res.StatusCode > 0) return;
            }
            catch
            {
                // not ready yet
            }

            await Task.Delay(400, cancellationToken);
        }

        throw new TimeoutException(
            "استغرق تشغيل الخادم وقتاً أطول من المتوقع.\n" +
            $"يمكنك مراجعة السجل: {_logPath}");
    }

    private string ReadLogTail(int lines)
    {
        try
        {
            if (!File.Exists(_logPath)) return "(لا يوجد سجل)";
            var all = File.ReadAllLines(_logPath);
            var take = Math.Max(0, all.Length - lines);
            return string.Join(Environment.NewLine, all.Skip(take));
        }
        catch
        {
            return "(تعذّر قراءة السجل)";
        }
    }

    private static int FindFreePort()
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;
        listener.Stop();
        return port;
    }

    public void Dispose()
    {
        try
        {
            if (_process is { HasExited: false })
            {
                // Try graceful kill of the process tree (node + children)
                _process.Kill(entireProcessTree: true);
                _process.WaitForExit(5000);
            }
        }
        catch { /* best effort */ }
        finally
        {
            _process?.Dispose();
            _process = null;
        }
    }
}
