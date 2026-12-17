using System;
using System.IO;
using System.Reflection;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;

// Run alongside the packaged executable, without a GUI session or network.
class Smoke {
    [STAThread]
    public static void Main(string[] args) {
        var home = AppDomain.CurrentDomain.BaseDirectory;
        var type = Assembly.LoadFrom(Path.Combine(home, "LayoutProof.exe")).GetType("LayoutProof");
        var app = new Application();
        var ui = Activator.CreateInstance(type);
        var window = (Window)type.GetField("window", BindingFlags.Instance | BindingFlags.NonPublic).GetValue(ui);
        var view = (FrameworkElement)window.Content;
        ((System.Windows.Controls.Panel)view).Background = window.Background;
        var size = new Size(646,531);
        view.Measure(size);
        view.Arrange(new Rect(size));
        view.UpdateLayout();
        var picture = new RenderTargetBitmap(1292,1062,192,192,PixelFormats.Pbgra32);
        picture.Render(view);
        var png = new PngBitmapEncoder();
        png.Frames.Add(BitmapFrame.Create(picture));
        using (var file = File.Create(Path.Combine(args[0], "desktop.png"))) png.Save(file);
        var path = (string)type.GetMethod("Generate").Invoke(null, new object[]{
           Path.Combine(home, "examples","broken.html"), "smart", args[0] });
        var html = File.ReadAllText(path);
        if (!html.Contains("\"breakpoints\":[480]") || !html.Contains("page-overflow") ||
            !html.Contains("\"width\":481,\"findings\":[]"))
            throw new Exception("Unexpected scan results");
        Console.WriteLine("Desktop scan OK " + path);
    }
}
