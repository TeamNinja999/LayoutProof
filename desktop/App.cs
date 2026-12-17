using System;
using System.IO;
using System.Diagnostics;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Markup;
using System.Windows.Media.Imaging;
using Microsoft.Win32;

class LayoutProof {
    static readonly string Home = AppDomain.CurrentDomain.BaseDirectory;
    static readonly string Reports = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "LayoutProof", "Reports");
    static readonly string[] Widths = { "360,768,1280", "320,360,375,390,430", "320,375,390,430,768,1024,1280,1440" };
    readonly Window window;
    readonly TextBox target;
    readonly TextBlock status;
    readonly ComboBox sizes;
    readonly ProgressBar progress;
    readonly Button scan, example, browse;
    bool running;

    T Get<T>(string name) { return (T)window.FindName(name); }
    static void Open(string path) {
        Process.Start(new ProcessStartInfo(path) { UseShellExecute = true });
    }
    public LayoutProof() {
        using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("Window.xaml"))
            window = (Window)XamlReader.Load(stream);
        var icon = new BitmapImage(new Uri(Path.Combine(Home, "assets", "icon.png")));
        window.Icon = icon;
        Get<Image>("Logo").Source = icon;
        Get<TextBlock>("Version").Text = "v" + Assembly.GetExecutingAssembly().GetName().Version.ToString(3);
        target = Get<TextBox>("Target");
        status = Get<TextBlock>("Status");
        sizes = Get<ComboBox>("Sizes");
        progress = Get<ProgressBar>("Progress");
        scan = Get<Button>("Scan");
        example = Get<Button>("Example");
        browse = Get<Button>("Browse");
        target.TextChanged += delegate { Get<TextBlock>("Hint").Visibility = target.Text.Length > 0 ? Visibility.Hidden : Visibility.Visible; };
        browse.Click += delegate {
            var dialog = new OpenFileDialog { Filter = "HTML pages|*.html;*.htm", CheckFileExists = true };
            if (dialog.ShowDialog(window) == true) target.Text = dialog.FileName;
        };
        scan.Click += delegate { Run(false); };
        example.Click += delegate { Run(true); };
        Get<Button>("Reports").Click += delegate { Directory.CreateDirectory(Reports); Open(Reports); };
        Get<Button>("Guide").Click += delegate { Open("https://teamninja999.github.io/LayoutProof/"); };
        window.Closing += (sender, e) => { if (running) { e.Cancel = true; status.Text = "Please wait until this scan completes before closing."; } };
    }

    public static string Address(string raw) {
        var input = raw.Trim();
        if (input.Contains("\"") || input.Contains("\r") || input.Contains("\n")) throw new ArgumentException("Check the page address.");
        if (Path.IsPathRooted(input) && !input.StartsWith(@"\\") &&
            (input.EndsWith(".html", StringComparison.OrdinalIgnoreCase) || input.EndsWith(".htm", StringComparison.OrdinalIgnoreCase)) && File.Exists(input))
            return Path.GetFullPath(input);
        Uri uri;
        if (!input.Contains("://") && input.Length > 0) input = "https://" + input;
        if (!Uri.TryCreate(input, UriKind.Absolute, out uri) || (uri.Scheme != "http" && uri.Scheme != "https") ||
            uri.UserInfo.Length > 0 || uri.Host.Length == 0 || input.Contains("\\"))
            throw new ArgumentException("Enter a website address or choose an HTML file. For a local server, include http://.");
        return uri.AbsoluteUri;
    }

    public static string Generate(string input, string widths, string folder) {
        Directory.CreateDirectory(folder);
        var path = Path.Combine(folder, "Scan-" + DateTime.Now.ToString("yyyy-MM-dd-HHmmss") + "-" + Guid.NewGuid().ToString("N").Substring(0,6) + ".html");
        var start = new ProcessStartInfo {
            FileName = Path.Combine(Home, "node.exe"), WorkingDirectory = Home,
            Arguments = "dist/cli.js --fail-on never --timeout 20000 --widths " +
                (widths == "smart" ? Widths[0] + " --smart" : widths) +
                " --report \"" + path + "\" -- \"" + Address(input) + "\"",
            UseShellExecute = false, CreateNoWindow = true, RedirectStandardError = true
        };
        start.EnvironmentVariables.Remove("NODE_OPTIONS");
        start.EnvironmentVariables.Remove("NODE_PATH");
        using (var process = Process.Start(start)) {
            string error = process.StandardError.ReadToEnd();
            process.WaitForExit();
            if (process.ExitCode != 0 || !File.Exists(path)) {
                if (error.Contains("Cannot start")) throw new Exception("Chrome or Edge could not start. Check that one is installed and try again.");
                if (error.Contains("CERT_")) throw new Exception("The browser rejected the site's certificate. Check the address and try another page.");
                throw new Exception("Scan failed. Check that the page opens in Chrome or Edge. " + error.Substring(0, Math.Min(100, error.Length)));
            }
        }
        return path;
    }
    async void Run(bool demo) {
        if (running) return;
        try {
            var input = demo ? Path.Combine(Home, "examples", "broken.html") : Address(target.Text);
            var widths = demo || sizes.SelectedIndex == 3 ? "smart" : Widths[sizes.SelectedIndex];
            running = progress.IsIndeterminate = true;
            scan.IsEnabled = example.IsEnabled = browse.IsEnabled = sizes.IsEnabled = target.IsEnabled = false;
            status.Text = widths == "smart" ? "Finding CSS breakpoints and checking nearby widths…" :
                "Checking " + widths.Split(',').Length + " widths and capturing screenshots…";
            var report = await Task.Run(() => Generate(input, widths, Reports));
            status.Text = demo ? "Demo complete. Compare 480 and 481 px in the report." : "Report saved. You can reopen it from the reports folder.";
            Open(report);
        } catch (Exception error) { status.Text = error.Message; }
        finally {
            running = progress.IsIndeterminate = false;
            scan.IsEnabled = example.IsEnabled = browse.IsEnabled = sizes.IsEnabled = target.IsEnabled = true;
        }
    }
    [STAThread]
    public static void Main() {
        var app = new Application();
        var ui = new LayoutProof();
        app.Run(ui.window);
    }
}
