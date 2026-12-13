namespace ALGBooks.Desktop;

internal static class Program
{
    [STAThread]
    static void Main(string[] args)
    {
        ApplicationConfiguration.Initialize();

        // Single instance
        using var mutex = new Mutex(initiallyOwned: true, name: "ALG-BOOKS-Desktop-SingleInstance", out bool createdNew);
        if (!createdNew)
        {
            // Another instance is running. Try to bring it to front by broadcasting a simple message.
            // For simplicity, just show a message.
            MessageBox.Show(
                "ALG - BOOKS يعمل بالفعل.\nيمكنك فتحه من أيقونة شريط المهام (System Tray).",
                AppInfo.Name,
                MessageBoxButtons.OK,
                MessageBoxIcon.Information,
                MessageBoxDefaultButton.Button1,
                MessageBoxOptions.RtlReading | MessageBoxOptions.RightAlign);
            return;
        }

        bool startMinimized = args.Any(a => string.Equals(a, "--minimized", StringComparison.OrdinalIgnoreCase));

        var server = new ServerManager();
        var form = new MainForm(server, startMinimized);

        Application.Run(form);
    }
}
