# make-icon.ps1 - generate launcher icons (green rounded square with white baht sign)
# Output: res/mipmap-*/ic_launcher.png
# NOTE: keep ASCII-only.

$ErrorActionPreference = 'Stop'
$ProjDir = Split-Path -Parent $MyInvocation.MyCommand.Path

Add-Type -AssemblyName System.Drawing

function New-Icon([int]$size, [string]$path) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    try {
        $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
        $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
        $g.Clear([System.Drawing.Color]::Transparent)

        $bg = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 0, 108, 73))
        $radius = [int]($size * 0.22)
        $path2 = New-Object System.Drawing.Drawing2D.GraphicsPath
        $d = $radius * 2
        $path2.AddArc(0, 0, $d, $d, 180, 90)
        $path2.AddArc($size - $d - 1, 0, $d, $d, 270, 90)
        $path2.AddArc($size - $d - 1, $size - $d - 1, $d, $d, 0, 90)
        $path2.AddArc(0, $size - $d - 1, $d, $d, 90, 90)
        $path2.CloseFigure()
        $g.FillPath($bg, $path2)

        $white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)
        $font = New-Object System.Drawing.Font('Tahoma', ($size * 0.52), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
        $fmt = New-Object System.Drawing.StringFormat
        $fmt.Alignment = [System.Drawing.StringAlignment]::Center
        $fmt.LineAlignment = [System.Drawing.StringAlignment]::Center
        $g.DrawString([char]0x0E3F, $font, $white, (New-Object System.Drawing.RectangleF(0, 0, $size, $size)), $fmt)

        $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
    } finally {
        $g.Dispose()
        $bmp.Dispose()
    }
}

$targets = @(
    @{ dir = 'mipmap-mdpi';    size = 48 },
    @{ dir = 'mipmap-hdpi';    size = 72 },
    @{ dir = 'mipmap-xhdpi';   size = 96 },
    @{ dir = 'mipmap-xxhdpi';  size = 144 },
    @{ dir = 'mipmap-xxxhdpi'; size = 192 }
)

foreach ($t in $targets) {
    $dir = Join-Path $ProjDir ('res\' + $t.dir)
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
    New-Icon $t.size (Join-Path $dir 'ic_launcher.png')
    Write-Host ("wrote res/{0}/ic_launcher.png ({1}px)" -f $t.dir, $t.size)
}
