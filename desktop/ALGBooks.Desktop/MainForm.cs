using System.Diagnostics;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace ALGBooks.Desktop;

public sealed class MainForm : Form
{
    private readonly ServerManager _server;
    private readonly UpdateService _updater = new();
    private readonly WebView2 _webView;
    private readonly NotifyIcon _tray;
    private readonly ToolStripMenuItem _startupMenuItem;
    private readonly Panel _splash;
    private readonly Label _splashStatus;
    private readonly Label _splashTitle;
    private readonly System.Windows.Forms.Timer _startupUpdateTimer;
    private bool _allowClose;
    private bool _updateCheckInFlight;
    private UpdateInfo? _lastUpdateInfo;

    private const string StartupRegPath = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string StartupRegName = "ALG-BOOKS";

    private readonly bool _startMinimized;

    public MainForm(ServerManager server, bool startMinimized = false)
    {
        _server = server;
        _startMinimized = startMinimized;

        Text = $"{AppInfo.Name} — {AppInfo.Tagline}";
        StartPosition = FormStartPosition.CenterScreen;
        WindowState = startMinimized ? FormWindowState.Minimized : FormWindowState.Maximized;
        MinimumSize = new Size(1100, 720);
        BackColor = ColorTranslator.FromHtml("#0B1120");
        ForeColor = ColorTranslator.FromHtml("#E5EAF3");
        Icon = LoadIcon();
        AutoScaleMode = AutoScaleMode.Dpi;
        if (startMinimized)
        {
            ShowInTaskbar = false;
            Opacity = 0; // avoid flash; will be shown properly when restored
        }

        // Splash / loading panel
        _splash = new Panel
        {
            Dock = DockStyle.Fill,
            BackColor = ColorTranslator.FromHtml("#0B1120"),
        };

        var splashCenter = new Panel
        {
            Width = 520,
            Height = 260,
            BackColor = ColorTranslator.FromHtml("#0B1120"),
        };

        _splashTitle = new Label
        {
            Dock = DockStyle.Top,
            Height = 56,
            Text = "ALG - BOOKS",
            Font = new Font("Segoe UI", 28f, FontStyle.Bold, GraphicsUnit.Point),
            ForeColor = Color.White,
            TextAlign = ContentAlignment.MiddleCenter,
        };

        var splashSub = new Label
        {
            Dock = DockStyle.Top,
            Height = 30,
            Text = "نظام إدارة المكتبة والمطبعة",
            Font = new Font("Cairo", 12f, FontStyle.Regular, GraphicsUnit.Point),
            ForeColor = ColorTranslator.FromHtml("#94A3B8"),
            TextAlign = ContentAlignment.MiddleCenter,
        };

        var splashAccent = new Panel
        {
            Dock = DockStyle.Top,
            Height = 4,
            Padding = new Padding(180, 0, 180, 0),
            BackColor = ColorTranslator.FromHtml("#0B1120"),
        };
        var splashAccentBar = new Panel
        {
            Dock = DockStyle.Top,
            Height = 4,
            BackColor = ColorTranslator.FromHtml("#38BDF8"),
        };
        splashAccent.Controls.Add(splashAccentBar);

        _splashStatus = new Label
        {
            Dock = DockStyle.Top,
            Height = 60,
            Text = "جارٍ تشغيل الخادم المحلي...",
            Font = new Font("Cairo", 10.5f, FontStyle.Regular, GraphicsUnit.Point),
            ForeColor = ColorTranslator.FromHtml("#7DD3FC"),
            TextAlign = ContentAlignment.MiddleCenter,
            Padding = new Padding(0, 16, 0, 0),
        };

        var splashVersion = new Label
        {
            Dock = DockStyle.Bottom,
            Height = 26,
            Text = $"v{AppInfo.Version}  •  {AppInfo.Developer}",
            Font = new Font("Segoe UI", 9f, FontStyle.Regular, GraphicsUnit.Point),
            ForeColor = ColorTranslator.FromHtml("#475569"),
            TextAlign = ContentAlignment.MiddleCenter,
        };

        splashCenter.Controls.Add(_splashStatus);
        splashCenter.Controls.Add(splashAccent);
        splashCenter.Controls.Add(splashSub);
        splashCenter.Controls.Add(_splashTitle);
        splashCenter.Controls.Add(splashVersion);

        _splash.Controls.Add(splashCenter);
        _splash.Resize += (_, _) => CenterSplash(splashCenter);
        CenterSplash(splashCenter);

        // WebView2
        _webView = new WebView2
        {
            Dock = DockStyle.Fill,
            Visible = false,
            DefaultBackgroundColor = ColorTranslator.FromHtml("#0B1120"),
        };

        Controls.Add(_webView);
        Controls.Add(_splash);

        // Tray
        _startupMenuItem = new ToolStripMenuItem("تشغيل مع بدء Windows", null, (_, _) => ToggleRunAtStartup())
        {
            Checked = GetRunAtStartup(),
            CheckOnClick = false,
        };

        var trayMenu = new ContextMenuStrip();
        trayMenu.RightToLeft = RightToLeft.Yes;
        trayMenu.Renderer = new ToolStripProfessionalRenderer();
        trayMenu.Items.Add("فتح ALG - BOOKS", null, (_, _) => ShowFromTray());
        trayMenu.Items.Add("التحقق من التحديثات", null, async (_, _) => { ShowFromTray(); await CheckForUpdatesAsync(userInitiated: true); });
        trayMenu.Items.Add(new ToolStripSeparator());
        trayMenu.Items.Add(_startupMenuItem);
        trayMenu.Items.Add("صفحة الإصدارات", null, (_, _) => UpdateService.OpenReleasesPage());
        trayMenu.Items.Add(new ToolStripSeparator());
        trayMenu.Items.Add("خروج", null, (_, _) => ExitApp());

        _tray = new NotifyIcon
        {
            Icon = Icon,
            Text = "ALG - BOOKS",
            Visible = true,
            ContextMenuStrip = trayMenu,
        };
        _tray.DoubleClick += (_, _) => ShowFromTray();

        // Startup update check (silent, delayed)
        _startupUpdateTimer = new System.Windows.Forms.Timer { Interval = 8000 };
        _startupUpdateTimer.Tick += async (_, _) =>
        {
            _startupUpdateTimer.Stop();
            await CheckForUpdatesAsync(userInitiated: false);
        };

        Shown += async (_, _) =>
        {
            NativeMethods.ApplyRoundedCorners(Handle, dark: true);
            if (_startMinimized)
            {
                // Start hidden in tray; initialization continues normally.
                Visible = false;
                Opacity = 1;
                WindowState = FormWindowState.Maximized;
                ShowInTaskbar = true;
            }
            await InitializeAsync();
        };

        FormClosing += OnFormClosing;
    }

    private static Icon LoadIcon()
    {
        try
        {
            var icoPath = Path.Combine(AppContext.BaseDirectory, "app.ico");
            if (File.Exists(icoPath)) return new Icon(icoPath);
        }
        catch { }
        return SystemIcons.Application;
    }

    private static void CenterSplash(Panel center)
    {
        if (center.Parent == null) return;
        center.Left = Math.Max(0, (center.Parent.ClientSize.Width - center.Width) / 2);
        center.Top = Math.Max(0, (center.Parent.ClientSize.Height - center.Height) / 2);
    }

    private async Task InitializeAsync()
    {
        try
        {
            SetSplashStatus("جارٍ تشغيل الخادم المحلي...");

            // Start server and WebView2 initialization in parallel
            var serverTask = _server.StartAsync();
            var webViewTask = EnsureWebViewAsync();

            await serverTask;
            SetSplashStatus("جارٍ تجهيز الواجهة...");
            await webViewTask;

            NavigateToApp();
        }
        catch (Exception ex)
        {
            ShowStartupError(ex);
        }
    }

    private async Task EnsureWebViewAsync()
    {
        try
        {
            var userData = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "ALG-BOOKS", "WebView2");
            Directory.CreateDirectory(userData);
            var env = await CoreWebView2Environment.CreateAsync(null, userData);
            await _webView.EnsureCoreWebView2Async(env);

            _webView.CoreWebView2.Settings.IsStatusBarEnabled = false;
            _webView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = true;
            _webView.CoreWebView2.Settings.AreDevToolsEnabled = false;
            _webView.CoreWebView2.Settings.IsZoomControlEnabled = true;
            _webView.CoreWebView2.Settings.AreBrowserAcceleratorKeysEnabled = true;

            _webView.CoreWebView2.NavigationCompleted += (_, e) =>
            {
                if (e.IsSuccess)
                {
                    _splash.Visible = false;
                    _webView.Visible = true;
                }
            };

            _webView.CoreWebView2.WebMessageReceived += OnWebMessageReceived;
            _webView.CoreWebView2.DocumentTitleChanged += (_, _) =>
            {
                var t = _webView.CoreWebView2?.DocumentTitle;
                if (!string.IsNullOrWhiteSpace(t))
                    Text = t.Contains("ALG") ? t : $"{t} — {AppInfo.Name}";
            };

            // Inject a small bridge so the web app can detect desktop mode and request updates
            await _webView.CoreWebView2.AddScriptToExecuteOnDocumentCreatedAsync(GetBridgeScript());
        }
        catch (WebView2RuntimeNotFoundException)
        {
            throw new InvalidOperationException(
                "لم يتم العثور على WebView2 Runtime المطلوب لتشغيل الواجهة.\n\n" +
                "قم بتثبيت Microsoft Edge WebView2 Runtime ثم أعد تشغيل البرنامج.\n" +
                "https://go.microsoft.com/fwlink/p/?LinkId=2124703");
        }
    }

    private void NavigateToApp()
    {
        _webView.Source = new Uri(_server.Url);
        _startupUpdateTimer.Start();
    }

    private void SetSplashStatus(string text)
    {
        if (InvokeRequired) { BeginInvoke(() => SetSplashStatus(text)); return; }
        _splashStatus.Text = text;
    }

    private void ShowStartupError(Exception ex)
    {
        if (InvokeRequired) { BeginInvoke(() => ShowStartupError(ex)); return; }

        // Make sure the window is visible so the user can see the error
        Visible = true;
        Show();
        Opacity = 1;
        ShowInTaskbar = true;
        WindowState = FormWindowState.Normal;
        CenterToScreen();

        _splash.Visible = true;
        _webView.Visible = false;
        _splashStatus.ForeColor = ColorTranslator.FromHtml("#FCA5A5");
        _splashStatus.Text = "تعذّر تشغيل البرنامج";

        var msg = ex.Message;
        var logPath = _server.LogPath;

        var details = new TextBox
        {
            Multiline = true,
            ReadOnly = true,
            ScrollBars = ScrollBars.Vertical,
            Dock = DockStyle.Bottom,
            Height = 220,
            BackColor = ColorTranslator.FromHtml("#1F2937"),
            ForeColor = ColorTranslator.FromHtml("#E5E7EB"),
            Font = new Font("Consolas", 9f, FontStyle.Regular, GraphicsUnit.Point),
            Text = msg + Environment.NewLine + Environment.NewLine + "Log: " + logPath,
            BorderStyle = BorderStyle.FixedSingle,
        };

        var actions = new FlowLayoutPanel
        {
            Dock = DockStyle.Bottom,
            Height = 56,
            FlowDirection = FlowDirection.RightToLeft,
            Padding = new Padding(16, 10, 16, 10),
            BackColor = ColorTranslator.FromHtml("#111827"),
        };

        var openLog = new Button
        {
            Text = "فتح السجل",
            Width = 120,
            Height = 36,
            FlatStyle = FlatStyle.Flat,
            BackColor = ColorTranslator.FromHtml("#1F2937"),
            ForeColor = Color.White,
        };
        openLog.FlatAppearance.BorderColor = ColorTranslator.FromHtml("#475569");
        openLog.Click += (_, _) =>
        {
            try { Process.Start(new ProcessStartInfo { FileName = logPath, UseShellExecute = true }); } catch { }
        };

        var openConfig = new Button
        {
            Text = "فتح config.env",
            Width = 130,
            Height = 36,
            FlatStyle = FlatStyle.Flat,
            BackColor = ColorTranslator.FromHtml("#2563EB"),
            ForeColor = Color.White,
        };
        openConfig.FlatAppearance.BorderColor = ColorTranslator.FromHtml("#2563EB");
        openConfig.Click += (_, _) =>
        {
            try
            {
                // Prefer a user-writable config in LOCALAPPDATA
                var appData = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "ALG-BOOKS");
                Directory.CreateDirectory(appData);
                var userConfig = Path.Combine(appData, "config.env");
                var installConfig = Path.Combine(AppContext.BaseDirectory, "config.env");

                string configPath = userConfig;
                if (!File.Exists(userConfig))
                {
                    // Seed from install config if present, otherwise create a template
                    if (File.Exists(installConfig))
                    {
                        try { File.Copy(installConfig, userConfig); } catch { /* fall back */ }
                    }
                    if (!File.Exists(userConfig))
                    {
                        File.WriteAllText(userConfig,
                            "# ALG - BOOKS configuration" + Environment.NewLine +
                            "# Set your database connection string below:" + Environment.NewLine +
                            "DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/algbooks" + Environment.NewLine);
                    }
                }
                Process.Start(new ProcessStartInfo { FileName = "notepad.exe", Arguments = $"\"{configPath}\"", UseShellExecute = true });
            }
            catch
            {
                // Fallback: try opening the install-dir config directly
                try
                {
                    var installConfig = Path.Combine(AppContext.BaseDirectory, "config.env");
                    Process.Start(new ProcessStartInfo { FileName = "notepad.exe", Arguments = $"\"{installConfig}\"", UseShellExecute = true });
                }
                catch { }
            }
        };

        var exitBtn = new Button
        {
            Text = "إغلاق",
            Width = 100,
            Height = 36,
            FlatStyle = FlatStyle.Flat,
            BackColor = ColorTranslator.FromHtml("#7F1D1D"),
            ForeColor = Color.White,
        };
        exitBtn.FlatAppearance.BorderColor = ColorTranslator.FromHtml("#991B1B");
        exitBtn.Click += (_, _) => ExitApp();

        actions.Controls.Add(openConfig);
        actions.Controls.Add(openLog);
        actions.Controls.Add(exitBtn);

        // Avoid adding duplicates on repeated errors
        if (_splash.Controls.OfType<TextBox>().Any()) return;
        _splash.Controls.Add(details);
        _splash.Controls.Add(actions);
    }

    private void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        try
        {
            var json = e.WebMessageAsJson;
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;
            var type = root.TryGetProperty("type", out var t) ? t.GetString() : null;
            switch (type)
            {
                case "getVersion":
                    PostToWeb(new { type = "version", version = AppInfo.Version, name = AppInfo.Name });
                    break;
                case "checkForUpdates":
                    _ = CheckForUpdatesAsync(userInitiated: true);
                    break;
                case "openReleases":
                    UpdateService.OpenReleasesPage();
                    break;
                case "getRunAtStartup":
                    PostToWeb(new { type = "runAtStartup", value = GetRunAtStartup() });
                    break;
                case "setRunAtStartup":
                    {
                        var value = root.TryGetProperty("value", out var v) && v.GetBoolean();
                        SetRunAtStartup(value);
                        _startupMenuItem.Checked = GetRunAtStartup();
                        PostToWeb(new { type = "runAtStartup", value = GetRunAtStartup() });
                        break;
                    }
                case "quit":
                    ExitApp();
                    break;
            }
        }
        catch
        {
            // ignore malformed messages
        }
    }

    private void PostToWeb(object payload)
    {
        if (_webView.CoreWebView2 == null) return;
        var json = JsonSerializer.Serialize(payload);
        _webView.CoreWebView2.PostWebMessageAsJson(json);
    }

    private async Task CheckForUpdatesAsync(bool userInitiated)
    {
        if (_updateCheckInFlight)
        {
            if (userInitiated)
                MessageBox.Show(this, "جارٍ التحقق من التحديثات بالفعل...", AppInfo.Name,
                    MessageBoxButtons.OK, MessageBoxIcon.Information,
                    MessageBoxDefaultButton.Button1,
                    MessageBoxOptions.RtlReading | MessageBoxOptions.RightAlign);
            return;
        }

        _updateCheckInFlight = true;
        try
        {
            PostToWeb(new { type = "updateStatus", status = "checking" });
            var info = await _updater.CheckForUpdatesAsync();
            _lastUpdateInfo = info;

            if (info == null)
            {
                PostToWeb(new { type = "updateStatus", status = "error", message = "تعذّر الوصول إلى خادم التحديثات." });
                if (userInitiated)
                {
                    MessageBox.Show(this,
                        "تعذّر التحقق من التحديثات حالياً.\nتأكّد من اتصال الإنترنت ثم حاول مرة أخرى.",
                        AppInfo.Name, MessageBoxButtons.OK, MessageBoxIcon.Information,
                        MessageBoxDefaultButton.Button1,
                        MessageBoxOptions.RtlReading | MessageBoxOptions.RightAlign);
                }
                return;
            }

            if (info.UpdateAvailable)
            {
                PostToWeb(new
                {
                    type = "updateStatus",
                    status = "available",
                    currentVersion = info.CurrentVersion,
                    latestVersion = info.LatestVersion,
                    releaseName = info.ReleaseName,
                    body = info.Body,
                    url = info.HtmlUrl,
                });

                ShowUpdateDialog(info);
            }
            else
            {
                PostToWeb(new
                {
                    type = "updateStatus",
                    status = "none",
                    currentVersion = info.CurrentVersion,
                    latestVersion = info.LatestVersion,
                });

                if (userInitiated)
                {
                    MessageBox.Show(this,
                        $"أنت تستخدم أحدث إصدار من {AppInfo.Name}.\n\nالإصدار الحالي: v{info.CurrentVersion}",
                        AppInfo.Name, MessageBoxButtons.OK, MessageBoxIcon.Information,
                        MessageBoxDefaultButton.Button1,
                        MessageBoxOptions.RtlReading | MessageBoxOptions.RightAlign);
                }
            }
        }
        catch (Exception ex)
        {
            PostToWeb(new { type = "updateStatus", status = "error", message = ex.Message });
            if (userInitiated)
            {
                MessageBox.Show(this,
                    "حدث خطأ أثناء التحقق من التحديثات.\n\n" + ex.Message,
                    AppInfo.Name, MessageBoxButtons.OK, MessageBoxIcon.Warning,
                    MessageBoxDefaultButton.Button1,
                    MessageBoxOptions.RtlReading | MessageBoxOptions.RightAlign);
            }
        }
        finally
        {
            _updateCheckInFlight = false;
        }
    }

    private void ShowUpdateDialog(UpdateInfo info)
    {
        if (InvokeRequired) { BeginInvoke(() => ShowUpdateDialog(info)); return; }
        using var dlg = new UpdateDialog(info, _updater);
        dlg.ShowDialog(this);
    }

    private void ShowFromTray()
    {
        Visible = true;
        Show();
        Opacity = 1;
        ShowInTaskbar = true;
        WindowState = FormWindowState.Maximized;
        Activate();
        BringToFront();
    }

    private void OnFormClosing(object? sender, FormClosingEventArgs e)
    {
        // When the user clicks X: exit the app (server must stop too).
        // The web UI has its own soft-close confirmation; the desktop host is the real process.
        if (_allowClose) return;

        // If it's a Windows shutdown/logoff, allow.
        if (e.CloseReason == CloseReason.WindowsShutDown || e.CloseReason == CloseReason.TaskManagerClosing)
        {
            Cleanup();
            return;
        }

        // Confirm exit
        var result = MessageBox.Show(
            this,
            "هل تريد إغلاق ALG - BOOKS؟\nسيتم إيقاف الخادم المحلي وإغلاق البرنامج.",
            AppInfo.Name,
            MessageBoxButtons.YesNo,
            MessageBoxIcon.Question,
            MessageBoxDefaultButton.Button2,
            MessageBoxOptions.RtlReading | MessageBoxOptions.RightAlign);

        if (result != DialogResult.Yes)
        {
            e.Cancel = true;
            return;
        }

        Cleanup();
    }

    private void ExitApp()
    {
        _allowClose = true;
        Cleanup();
        _tray.Visible = false;
        Application.Exit();
    }

    private void Cleanup()
    {
        try { _startupUpdateTimer.Stop(); } catch { }
        try { _tray.Visible = false; } catch { }
        try { _server.Dispose(); } catch { }
    }

    // ── Run at startup (HKCU\...\Run) ───────────────────────────
    private static bool GetRunAtStartup()
    {
        try
        {
            using var key = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(StartupRegPath, writable: false);
            var value = key?.GetValue(StartupRegName) as string;
            return !string.IsNullOrWhiteSpace(value);
        }
        catch { return false; }
    }

    private static void SetRunAtStartup(bool enable)
    {
        try
        {
            using var key = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(StartupRegPath, writable: true)
                ?? Microsoft.Win32.Registry.CurrentUser.CreateSubKey(StartupRegPath);
            if (key == null) return;
            if (enable)
            {
                var exe = Application.ExecutablePath;
                key.SetValue(StartupRegName, $"\"{exe}\" --minimized");
            }
            else
            {
                key.DeleteValue(StartupRegName, throwOnMissingValue: false);
            }
        }
        catch { /* ignore */ }
    }

    private void ToggleRunAtStartup()
    {
        var next = !GetRunAtStartup();
        SetRunAtStartup(next);
        _startupMenuItem.Checked = GetRunAtStartup();
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        NativeMethods.ApplyRoundedCorners(Handle, dark: true);
    }

    private static string GetBridgeScript()
    {
        // Injects window.algDesktop for the web UI to detect desktop mode and talk to the host.
        return @"
(function(){
  if (window.algDesktop) return;
  const listeners = new Set();
  function emit(msg){ listeners.forEach(fn => { try{ fn(msg); }catch(e){} }); }
  window.chrome && window.chrome.webview && window.chrome.webview.addEventListener('message', e => emit(e.data));
  window.algDesktop = {
    isDesktop: true,
    version: null,
    post: (msg) => window.chrome && window.chrome.webview && window.chrome.webview.postMessage(msg),
    onMessage: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    getVersion: () => window.algDesktop.post({type:'getVersion'}),
    checkForUpdates: () => window.algDesktop.post({type:'checkForUpdates'}),
    openReleases: () => window.algDesktop.post({type:'openReleases'}),
    getRunAtStartup: () => window.algDesktop.post({type:'getRunAtStartup'}),
    setRunAtStartup: (v) => window.algDesktop.post({type:'setRunAtStartup', value: !!v}),
    quit: () => window.algDesktop.post({type:'quit'})
  };
  window.algDesktop.post({type:'getVersion'});
})();
";
    }
}
