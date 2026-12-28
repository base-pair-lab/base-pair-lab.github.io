# Serves this folder at http://localhost:<port>/ for local testing.
# Only this computer can reach it. Uses Windows PowerShell, so nothing needs installing.
param([int]$Port = 8080, [switch]$Open)

$root = (Resolve-Path $PSScriptRoot).Path.TrimEnd('\') + '\'
$types = @{
  '.html' = 'text/html; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
  '.js' = 'text/javascript; charset=utf-8'; '.json' = 'application/json; charset=utf-8'
  '.svg' = 'image/svg+xml'; '.png' = 'image/png'; '.ico' = 'image/x-icon'
  '.txt' = 'text/plain; charset=utf-8'; '.md' = 'text/plain; charset=utf-8'
  '.gb' = 'text/plain; charset=utf-8'; '.fasta' = 'text/plain; charset=utf-8'
}

$listener = $null
foreach ($candidate in $Port..($Port + 9)) {
  $try = New-Object Net.HttpListener
  $try.Prefixes.Add("http://localhost:$candidate/")
  try { $try.Start(); $listener = $try; $Port = $candidate; break } catch { $try.Close() }
}
if (-not $listener) { Write-Host 'No free port found.'; exit 1 }

$url = "http://localhost:$Port/"
Write-Host "Base Pair Lab:  $url"
Write-Host "Tests:          ${url}tests.html"
Write-Host 'Close this window or press Ctrl+C to stop.'
if ($Open) { Start-Process $url }

try {
  while ($listener.IsListening) {
    $pending = $listener.BeginGetContext($null, $null)
    while (-not $pending.AsyncWaitHandle.WaitOne(200)) { }
    $context = $listener.EndGetContext($pending)
    $response = $context.Response
    try {
      $relative = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath).TrimStart('/').Replace('/', '\')
      $path = [IO.Path]::GetFullPath([IO.Path]::Combine($root, $relative))
      if ($path.EndsWith('\')) { $path += 'index.html' }
      $inside = $path.StartsWith($root, [StringComparison]::OrdinalIgnoreCase)
      if ($inside -and [IO.File]::Exists($path)) {
        $bytes = [IO.File]::ReadAllBytes($path)
        $type = $types[[IO.Path]::GetExtension($path).ToLowerInvariant()]
        if (-not $type) { $type = 'application/octet-stream' }
        $response.ContentType = $type
      } else {
        $response.StatusCode = 404
        $response.ContentType = 'text/plain; charset=utf-8'
        $bytes = [Text.Encoding]::UTF8.GetBytes('Not found')
      }
      $response.Headers.Add('Cache-Control', 'no-store')
      $response.ContentLength64 = $bytes.Length
      if ($context.Request.HttpMethod -ne 'HEAD') { $response.OutputStream.Write($bytes, 0, $bytes.Length) }
    } catch {
      Write-Host "Request failed: $($_.Exception.Message)"
    } finally {
      try { $response.Close() } catch { }
    }
  }
} finally {
  $listener.Close()
}
