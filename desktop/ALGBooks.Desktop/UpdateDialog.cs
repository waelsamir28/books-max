using System.Drawing.Drawing2D;

namespace ALGBooks.Desktop;

public sealed class UpdateDialog : Form
{
    private readonly UpdateInfo _info;
    private readonly UpdateService _service;
    private readonly Label _statusLabel;
    private readonly ProgressBar _progress;
    private readonly Button _installButton;
    private readonly Button _laterButton;
    private readonly Button _openPageButton;
    private bool _downloading;

    public UpdateDialog(UpdateInfo info, UpdateService service)
    {
        _info = info;
        _service = service;

        Text = "تحديث ALG - BOOKS";
        StartPosition = FormStartPosition.CenterParent;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        MinimizeBox = false;
        ShowInTaskbar = false;
        AutoScaleMode = AutoScaleMode.Dpi;
        ClientSize = new Size(560, 420);
        BackColor = ColorTranslator.FromHtml("#111827");
        ForeColor = ColorTranslator.FromHtml("#E5EAF3");
        Font = new Font("Cairo", 10f, FontStyle.Regular, GraphicsUnit.Point);
        RightToLeft = RightToLeft.Yes;
        RightToLeftLayout = true;

        // Header panel
        var header = new Panel
        {
            Dock = DockStyle.Top,
            Height = 84,
            BackColor = ColorTranslator.FromHtml("#172554"),
            Padding = new Padding(20, 14, 20, 10),
        };

        var title = new Label
        {
            Dock = DockStyle.Top,
            Height = 34,
            Text = "يتوفر تحديث جديد لـ ALG - BOOKS",
            Font = new Font("Cairo", 16f, FontStyle.Bold, GraphicsUnit.Point),
            ForeColor = Color.White,
            TextAlign = ContentAlignment.MiddleRight,
            AutoEllipsis = true,
        };

        var subtitle = new Label
        {
            Dock = DockStyle.Top,
            Height = 22,
            Text = $"الإصدار الحالي v{_info.CurrentVersion}  ←  الإصدار الجديد v{_info.LatestVersion}",
            Font = new Font("Cairo", 9.5f, FontStyle.Regular, GraphicsUnit.Point),
            ForeColor = ColorTranslator.FromHtml("#93C5FD"),
            TextAlign = ContentAlignment.MiddleRight,
        };

        header.Controls.Add(subtitle);
        header.Controls.Add(title);

        // Body
        var body = new Panel
        {
            Dock = DockStyle.Fill,
            Padding = new Padding(20, 14, 20, 10),
            BackColor = ColorTranslator.FromHtml("#111827"),
        };

        var notesLabel = new Label
        {
            Dock = DockStyle.Top,
            Height = 24,
            Text = "ما الجديد في هذا الإصدار:",
            Font = new Font("Cairo", 10f, FontStyle.Bold, GraphicsUnit.Point),
            ForeColor = ColorTranslator.FromHtml("#F59E0B"),
            TextAlign = ContentAlignment.MiddleRight,
        };

        var notes = new TextBox
        {
            Dock = DockStyle.Fill,
            Multiline = true,
            ReadOnly = true,
            ScrollBars = ScrollBars.Vertical,
            BackColor = ColorTranslator.FromHtml("#1F2937"),
            ForeColor = ColorTranslator.FromHtml("#D7DFEA"),
            BorderStyle = BorderStyle.FixedSingle,
            Font = new Font("Cairo", 9.5f, FontStyle.Regular, GraphicsUnit.Point),
            Text = string.IsNullOrWhiteSpace(_info.Body) ? "• تحسينات عامة وإصلاحات." : _info.Body.Replace("\r\n", "\n").Replace("\n", Environment.NewLine),
            Margin = new Padding(0, 8, 0, 8),
        };

        var notesWrap = new Panel { Dock = DockStyle.Fill, Padding = new Padding(0, 8, 0, 8) };
        notesWrap.Controls.Add(notes);

        _statusLabel = new Label
        {
            Dock = DockStyle.Bottom,
            Height = 24,
            Text = _info.DownloadSize > 0 ? $"حجم التحديث: {FormatSize(_info.DownloadSize)}" : "جاهز للتحميل.",
            Font = new Font("Cairo", 9f, FontStyle.Regular, GraphicsUnit.Point),
            ForeColor = ColorTranslator.FromHtml("#94A3B8"),
            TextAlign = ContentAlignment.MiddleRight,
        };

        _progress = new ProgressBar
        {
            Dock = DockStyle.Bottom,
            Height = 10,
            Style = ProgressBarStyle.Continuous,
            Minimum = 0,
            Maximum = 100,
            Value = 0,
            Visible = false,
            MarqueeAnimationSpeed = 20,
        };

        body.Controls.Add(notesWrap);
        body.Controls.Add(notesLabel);
        body.Controls.Add(_progress);
        body.Controls.Add(_statusLabel);
        // Ensure correct dock order: Bottom items dock first, Top next, Fill last
        _statusLabel.SendToBack();
        _progress.SendToBack();
        notesLabel.BringToFront();
        notesWrap.BringToFront();

        // Footer
        var footer = new Panel
        {
            Dock = DockStyle.Bottom,
            Height = 64,
            Padding = new Padding(16, 12, 16, 12),
            BackColor = ColorTranslator.FromHtml("#17202E"),
        };

        _installButton = MakePrimaryButton("تحميل وتثبيت التحديث");
        _installButton.Width = 190;
        _installButton.Dock = DockStyle.Right;
        _installButton.Click += async (_, _) => await DownloadAndInstallAsync();

        _laterButton = MakeSecondaryButton("لاحقاً");
        _laterButton.Width = 100;
        _laterButton.Dock = DockStyle.Right;
        _laterButton.Click += (_, _) => Close();

        _openPageButton = MakeSecondaryButton("صفحة الإصدار");
        _openPageButton.Width = 130;
        _openPageButton.Dock = DockStyle.Left;
        _openPageButton.Click += (_, _) => UpdateService.OpenReleasesPage();

        var spacer = new Panel { Dock = DockStyle.Right, Width = 10 };

        footer.Controls.Add(_installButton);
        footer.Controls.Add(spacer);
        footer.Controls.Add(_laterButton);
        footer.Controls.Add(_openPageButton);

        Controls.Add(body);
        Controls.Add(footer);
        Controls.Add(header);

        // Load icon if available
        try
        {
            var icoPath = Path.Combine(AppContext.BaseDirectory, "app.ico");
            if (File.Exists(icoPath)) Icon = new Icon(icoPath);
        }
        catch { /* ignore */ }

        Shown += (_, _) => NativeMethods.ApplyRoundedCorners(Handle, dark: true);
    }

    private async Task DownloadAndInstallAsync()
    {
        if (_downloading) return;
        _downloading = true;
        _installButton.Enabled = false;
        _laterButton.Enabled = false;
        _openPageButton.Enabled = false;
        _progress.Visible = true;
        _progress.Value = 0;
        _statusLabel.Text = "جارٍ تحميل التحديث...";

        try
        {
            var progress = new Progress<int>(pct =>
            {
                if (IsDisposed) return;
                _progress.Value = Math.Clamp(pct, 0, 100);
                _statusLabel.Text = $"جارٍ تحميل التحديث... {pct}%";
            });

            var path = await _service.DownloadUpdateAsync(_info, progress, CancellationToken.None);
            _statusLabel.Text = "تم التحميل. جارٍ تشغيل المثبّت...";
            _progress.Value = 100;
            await Task.Delay(600);
            UpdateService.LaunchInstallerAndExit(path);
        }
        catch (Exception ex)
        {
            _downloading = false;
            _installButton.Enabled = true;
            _laterButton.Enabled = true;
            _openPageButton.Enabled = true;
            _progress.Visible = false;
            _statusLabel.Text = "فشل تحميل التحديث.";
            MessageBox.Show(this,
                "تعذّر تحميل التحديث.\n\n" + ex.Message,
                "ALG - BOOKS",
                MessageBoxButtons.OK,
                MessageBoxIcon.Warning,
                MessageBoxDefaultButton.Button1,
                MessageBoxOptions.RtlReading | MessageBoxOptions.RightAlign);
        }
    }

    private static Button MakePrimaryButton(string text)
    {
        var btn = new Button
        {
            Text = text,
            FlatStyle = FlatStyle.Flat,
            BackColor = ColorTranslator.FromHtml("#2563EB"),
            ForeColor = Color.White,
            Font = new Font("Cairo", 10f, FontStyle.Bold, GraphicsUnit.Point),
            Height = 40,
            Cursor = Cursors.Hand,
        };
        btn.FlatAppearance.BorderColor = ColorTranslator.FromHtml("#2563EB");
        btn.FlatAppearance.BorderSize = 1;
        btn.FlatAppearance.MouseOverBackColor = ColorTranslator.FromHtml("#3B82F6");
        btn.FlatAppearance.MouseDownBackColor = ColorTranslator.FromHtml("#1D4ED8");
        return btn;
    }

    private static Button MakeSecondaryButton(string text)
    {
        var btn = new Button
        {
            Text = text,
            FlatStyle = FlatStyle.Flat,
            BackColor = ColorTranslator.FromHtml("#1F2937"),
            ForeColor = ColorTranslator.FromHtml("#E5EAF3"),
            Font = new Font("Cairo", 9.5f, FontStyle.Regular, GraphicsUnit.Point),
            Height = 40,
            Cursor = Cursors.Hand,
        };
        btn.FlatAppearance.BorderColor = ColorTranslator.FromHtml("#475569");
        btn.FlatAppearance.BorderSize = 1;
        btn.FlatAppearance.MouseOverBackColor = ColorTranslator.FromHtml("#334155");
        btn.FlatAppearance.MouseDownBackColor = ColorTranslator.FromHtml("#0F172A");
        return btn;
    }

    private static string FormatSize(long bytes)
    {
        if (bytes < 1024) return bytes + " B";
        if (bytes < 1024 * 1024) return (bytes / 1024.0).ToString("0.#") + " KB";
        return (bytes / (1024.0 * 1024.0)).ToString("0.#") + " MB";
    }
}
