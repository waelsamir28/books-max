using System.Runtime.InteropServices;

namespace ALGBooks.Desktop;

internal static class NativeMethods
{
    // Windows 11 rounded corners
    public enum DwmWindowAttribute
    {
        DWMWA_WINDOW_CORNER_PREFERENCE = 33,
        DWMWA_USE_IMMERSIVE_DARK_MODE = 20,
        DWMWA_BORDER_COLOR = 34,
        DWMWA_CAPTION_COLOR = 35,
    }

    public enum DwmWindowCornerPreference
    {
        DWMWCP_DEFAULT = 0,
        DWMWCP_DONOTROUND = 1,
        DWMWCP_ROUND = 2,
        DWMWCP_ROUNDSMALL = 3,
    }

    [DllImport("dwmapi.dll")]
    public static extern int DwmSetWindowAttribute(IntPtr hwnd, DwmWindowAttribute attribute, ref int pvAttribute, int cbAttribute);

    [DllImport("user32.dll")]
    public static extern bool ReleaseCapture();

    [DllImport("user32.dll")]
    public static extern IntPtr SendMessage(IntPtr hWnd, int Msg, int wParam, int lParam);

    public const int WM_NCLBUTTONDOWN = 0xA1;
    public const int HTCAPTION = 0x2;

    public static void ApplyRoundedCorners(IntPtr handle, bool dark = true)
    {
        if (handle == IntPtr.Zero) return;
        try
        {
            int preference = (int)DwmWindowCornerPreference.DWMWCP_ROUND;
            DwmSetWindowAttribute(handle, DwmWindowAttribute.DWMWA_WINDOW_CORNER_PREFERENCE, ref preference, sizeof(int));

            int darkMode = dark ? 1 : 0;
            DwmSetWindowAttribute(handle, DwmWindowAttribute.DWMWA_USE_IMMERSIVE_DARK_MODE, ref darkMode, sizeof(int));

            // subtle border color (slate-700)
            int border = 0x00554333; // COLORREF is 0x00BBGGRR -> #334155
            DwmSetWindowAttribute(handle, DwmWindowAttribute.DWMWA_BORDER_COLOR, ref border, sizeof(int));
        }
        catch
        {
            // Non-Windows 11 or DWM unavailable: ignore gracefully.
        }
    }
}
