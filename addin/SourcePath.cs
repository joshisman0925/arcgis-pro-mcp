using System.Text.RegularExpressions;

namespace ProConnector;

/// <summary>
/// Pure rules for add_layer sources. Mirrors layerSourceProblem() in tools.mjs so a same-user process calling the
/// Named Pipe directly gets the same answer. Opening a UNC path makes Windows sign in to that host, so a source
/// suggested by untrusted text could disclose the user's credentials; only drive-letter paths and HTTPS pass.
/// No ArcGIS dependency, so tests/OutputPathTests can compile it on a machine without ArcGIS Pro.
/// </summary>
internal static partial class SourcePath
{
    // \x5C is the backslash. Neither a double backslash nor a literal URL prefix may appear in a string here:
    // scripts/check-package-privacy.ps1 reads them in the DLL as a UNC path or a drive path ("s:/").
    [GeneratedRegex(@"^[a-zA-Z]:[/\x5C]")] private static partial Regex DriveRoot();
    private static readonly string HttpsPrefix = Uri.UriSchemeHttps + Uri.SchemeDelimiter;

    /// <summary>Returns null when the raw source text is acceptable, otherwise the reason.</summary>
    internal static string? Problem(string? source)
    {
        if (string.IsNullOrEmpty(source)) return "Source cannot be empty.";
        if (DriveRoot().IsMatch(source)) return null;
        // The character after the prefix must start a host name; Uri would otherwise skip extra slashes.
        if (!source.StartsWith(HttpsPrefix, StringComparison.OrdinalIgnoreCase) || source.Length == HttpsPrefix.Length
            || source[HttpsPrefix.Length] is '/' or '\\' || !Uri.TryCreate(source, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps)
            return "Source must be an absolute path starting with a drive letter, or an HTTPS service URL. Network share (UNC), device and file URL sources are refused; add such data in Pro or use a mapped drive letter.";
        return string.IsNullOrEmpty(uri.UserInfo) ? null : "Source URL must not contain embedded credentials.";
    }
}
