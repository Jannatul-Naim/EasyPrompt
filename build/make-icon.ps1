# Generates build/icon.png (256x256) for Easy Prompt. Run: powershell -File build/make-icon.ps1
Add-Type -AssemblyName System.Drawing
$size = 256
$bmp = New-Object System.Drawing.Bitmap $size, $size
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.Clear([System.Drawing.Color]::Transparent)

# Rounded square with violet gradient
$r = 58; $pad = 8; $w = $size - 2 * $pad
$path = New-Object System.Drawing.Drawing2D.GraphicsPath
$path.AddArc($pad, $pad, $r, $r, 180, 90)
$path.AddArc($pad + $w - $r, $pad, $r, $r, 270, 90)
$path.AddArc($pad + $w - $r, $pad + $w - $r, $r, $r, 0, 90)
$path.AddArc($pad, $pad + $w - $r, $r, $r, 90, 90)
$path.CloseFigure()
$rect = New-Object System.Drawing.Rectangle $pad, $pad, $w, $w
$brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, ([System.Drawing.Color]::FromArgb(255, 91, 85, 246)), ([System.Drawing.Color]::FromArgb(255, 160, 92, 250)), 45
$g.FillPath($brush, $path)

function Add-Sparkle($cx, $cy, $rad, $inner) {
  $pts = @()
  for ($i = 0; $i -lt 8; $i++) {
    $ang = [Math]::PI / 4 * $i - [Math]::PI / 2
    $len = if ($i % 2 -eq 0) { $rad } else { $rad * $inner }
    $pts += New-Object System.Drawing.PointF ([float]($cx + [Math]::Cos($ang) * $len)), ([float]($cy + [Math]::Sin($ang) * $len))
  }
  $sp = New-Object System.Drawing.Drawing2D.GraphicsPath
  $sp.AddClosedCurve([System.Drawing.PointF[]]$pts, 0.15)
  return $sp
}

$white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)
$soft = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(215, 255, 255, 255))
$g.FillPath($white, (Add-Sparkle 118 138 74 0.26))
$g.FillPath($soft, (Add-Sparkle 186 76 30 0.3))
$g.FillPath($soft, (Add-Sparkle 190 186 20 0.3))

$out = Join-Path $PSScriptRoot 'icon.png'
$bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
Write-Output "Saved $out"
