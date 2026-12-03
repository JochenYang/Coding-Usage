# Build the app and tray icons from assets/images/logo.png.
#
# The source logo already carries its own transparency and rounded corners, so
# the icons are plain high-quality downscales — no white-keying, no extra
# clipping (the previous version keyed out near-white pixels and clipped a 22%
# corner radius, which would punch holes in the current logo's white strokes and
# shave corners it already has).
#
# Outputs:
#   build/app-icon.png         256px  the app icon: Windows installer (electron-builder
#                                     win.icon), the startup splash (index.html) and the
#                                     sidebar corner mark (Sidebar.tsx)
#   assets/images/tray-16.png  16px   tray icon at 100% scaling; also the base64
#                                     fallback inlined in electron/main.ts
#   assets/images/tray-24.png  24px   tray icon at 125-150%
#   assets/images/tray-32.png  32px   tray icon at 175% and up
#
# The tray icons are cropped to the artwork's opaque bounding box first: the logo
# ships ~8% transparent padding, which at 16px costs two pixels and leaves the
# icon letterboxed next to full-bleed tray icons. The app icon keeps the padding
# as authored.
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$src = Join-Path $root 'assets/images/logo.png'

function New-Scaled {
  param([System.Drawing.Image]$Source, [int]$Size)

  $current = New-Object System.Drawing.Bitmap($Source.Width, $Source.Height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($current)
  $g.DrawImage($Source, 0, 0, $Source.Width, $Source.Height)
  $g.Dispose()

  # Halve until one more step would overshoot: a single bicubic pass from 1254px
  # straight to 16px samples only a 4x4 neighbourhood and aliases badly.
  while ($current.Width -gt $Size) {
    $next = [Math]::Max($Size, [int][Math]::Floor($current.Width / 2))
    $bitmap = New-Object System.Drawing.Bitmap($next, $next, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g2 = [System.Drawing.Graphics]::FromImage($bitmap)
    $g2.Clear([System.Drawing.Color]::Transparent)
    $g2.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g2.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g2.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g2.DrawImage($current, 0, 0, $next, $next)
    $g2.Dispose()
    $current.Dispose()
    $current = $bitmap
  }

  return $current
}

function Get-OpaqueBounds {
  param([System.Drawing.Bitmap]$Bitmap, [int]$Threshold = 128)

  $minX = $Bitmap.Width
  $minY = $Bitmap.Height
  $maxX = -1
  $maxY = -1
  for ($y = 0; $y -lt $Bitmap.Height; $y++) {
    for ($x = 0; $x -lt $Bitmap.Width; $x++) {
      if ($Bitmap.GetPixel($x, $y).A -ge $Threshold) {
        if ($x -lt $minX) { $minX = $x }
        if ($x -gt $maxX) { $maxX = $x }
        if ($y -lt $minY) { $minY = $y }
        if ($y -gt $maxY) { $maxY = $y }
      }
    }
  }
  if ($maxX -lt 0) { return $null }
  # Compute into variables first: in a command's argument list PowerShell reads
  # `$maxX - $minX + 1` as arguments, not as arithmetic.
  $width = $maxX - $minX + 1
  $height = $maxY - $minY + 1
  return New-Object System.Drawing.Rectangle($minX, $minY, $width, $height)
}

$image = [System.Drawing.Image]::FromFile($src)
try {
  if ($image.Width -ne $image.Height) {
    throw "logo.png must be square (got $($image.Width)x$($image.Height))"
  }

  # The app icon: the artwork as authored, padding included.
  $app = New-Scaled -Source $image -Size 256
  try {
    $app.Save((Join-Path $root 'build/app-icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)
  }
  finally {
    $app.Dispose()
  }
  Write-Output 'build/app-icon.png 256px'

  # Tray icons: measure the opaque bounds on a 256px copy (the scan stays cheap),
  # map them back to the full-resolution source, crop a centred square there and
  # scale that.
  $probe = New-Scaled -Source $image -Size 256
  try {
    $bounds = Get-OpaqueBounds -Bitmap $probe
    if ($null -eq $bounds) { throw 'logo.png has no opaque pixels' }
    $ratio = $image.Width / $probe.Width
    $side = [Math]::Max($bounds.Width, $bounds.Height) * $ratio
    $left = ($bounds.Left + $bounds.Width / 2) * $ratio - $side / 2
    $top = ($bounds.Top + $bounds.Height / 2) * $ratio - $side / 2
    $left = [Math]::Max(0, [Math]::Min($left, $image.Width - $side))
    $top = [Math]::Max(0, [Math]::Min($top, $image.Height - $side))
    $rectX = [int][Math]::Round($left)
    $rectY = [int][Math]::Round($top)
    $rectSide = [int][Math]::Round($side)
    $rect = New-Object System.Drawing.Rectangle($rectX, $rectY, $rectSide, $rectSide)
  }
  finally {
    $probe.Dispose()
  }

  foreach ($size in 16, 24, 32) {
    $cropped = New-Object System.Drawing.Bitmap($rect.Width, $rect.Height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($cropped)
    $g.Clear([System.Drawing.Color]::Transparent)
    $g.DrawImage(
      $image,
      (New-Object System.Drawing.Rectangle(0, 0, $rect.Width, $rect.Height)),
      $rect,
      [System.Drawing.GraphicsUnit]::Pixel)
    $g.Dispose()
    $icon = New-Scaled -Source $cropped -Size $size
    try {
      $icon.Save((Join-Path $root "assets/images/tray-$size.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    }
    finally {
      $icon.Dispose()
      $cropped.Dispose()
    }
    Write-Output "assets/images/tray-$size.png ${size}px (cropped to $($rect.Width)x$($rect.Height) at $($rect.Left),$($rect.Top))"
  }
}
finally {
  $image.Dispose()
}
