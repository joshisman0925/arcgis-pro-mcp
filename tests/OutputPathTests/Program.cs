using System.IO;
using ProConnector;

// Same cases as test-tools.mjs outputPathProblem, plus Add-in-only drive-type rules.
string[] allowed = [
    @"D:\exports\map.png", "D:/exports/map.png", @"C:\work\out\buffer_100m", @"D:\資料\輸出 1\圖.pdf",
    @"D:\exports\.hidden\map.png", @"D:\a.b.c\report.v2.pdf"
];
string[] rejected = [
    "", "exports/map.png", @"\exports\map.png", @"\\server\share\map.png", @"\\?\D:\exports\map.png", @"\\.\D:\map.png",
    "D:map.png", @"D:\x\a.txt:s.png", @"D:\x\a.png::$DATA", @"D:\exports\NUL.png", @"D:\exports\con", @"D:\COM1\map.png",
    @"D:\exports\lpt¹.png", @"D:\exports\CONOUT$", @"D:\a\b.png.", @"D:\a\b.png ", @"D:\a.\b.png", @"D:\a\..\b.png",
    @"D:\a\.\b.png", @"D:\a\\b.png", @"D:\a\b<.png", @"D:\a\b|.png", "D:\\a\\b\u0001.png", @"D:\a\b?.png", @"D:\a\b*.png"
];
var failures = 0;
foreach (var p in allowed) if (OutputPath.Problem(p) is { } why) { failures++; Console.Error.WriteLine($"FAIL allowed rejected: {p} -> {why}"); }
foreach (var p in rejected) if (OutputPath.Problem(p) is null) { failures++; Console.Error.WriteLine($"FAIL rejected allowed: {p}"); }
if (OutputPath.Problem(null) is null) { failures++; Console.Error.WriteLine("FAIL null allowed"); }
if (OutputPath.DriveProblem(DriveType.Network) is null) { failures++; Console.Error.WriteLine("FAIL network drive allowed"); }
if (OutputPath.DriveProblem(DriveType.NoRootDirectory) is null) { failures++; Console.Error.WriteLine("FAIL missing drive allowed"); }
foreach (var t in new[] { DriveType.Fixed, DriveType.Removable, DriveType.Ram })
    if (OutputPath.DriveProblem(t) is { } why) { failures++; Console.Error.WriteLine($"FAIL {t} rejected: {why}"); }
// Same cases as test-tools.mjs layerSourceProblem.
string[] sourceAllowed = [
    "D:/data/a.tif", @"C:\GIS\專案\a.gdb\roads", "https://services.example.com/arcgis/rest/services/a/MapServer/0", "HTTPS://example.com/a?f=json"
];
string[] sourceRejected = [
    "", "a.tif", "D:a.tif", @"\\server\share\a.tif", "//server/share/a.tif", @"\/server/share/a.tif", @"\\?\UNC\server\share\a.tif", @"\\.\C:\a.tif",
    "file://server/share/a.tif", "file:////server/share/a.tif", "file:///D:/a.tif", @" \\server\share\a.tif", "http://example.com/a",
    @"https:\\server\a", "https:///server/a", "ftp://example.com/a", "https://user:pw@example.com/a", "https://user@example.com/a"
];
foreach (var s in sourceAllowed) if (SourcePath.Problem(s) is { } why) { failures++; Console.Error.WriteLine($"FAIL source rejected: {s} -> {why}"); }
foreach (var s in sourceRejected) if (SourcePath.Problem(s) is null) { failures++; Console.Error.WriteLine($"FAIL source allowed: {s}"); }
var total = allowed.Length + rejected.Length + 6 + sourceAllowed.Length + sourceRejected.Length;
Console.WriteLine(failures == 0 ? $"Path rule tests: {total} passed" : $"Path rule tests: {failures}/{total} failed");
return failures == 0 ? 0 : 1;
