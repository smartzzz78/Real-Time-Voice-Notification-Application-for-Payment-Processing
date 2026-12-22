# make-icon.ps1 - generate the cafe launcher icon (green square, white coffee cup)
# NOTE: keep ASCII-only.

$ErrorActionPreference = 'Stop'
$ProjDir = Split-Path -Parent $MyInvocation.MyCommand.Path

Add-Type -AssemblyName System.Drawing

function New-Icon([int]$size, [string]$path) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    try {
        $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
        $g.Clear([System.Drawing.Color]::Transparent)

        $bg = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 0, 108, 73))
        $r = [int]($size * 0.22)
        $d = $r * 2
        $shape = New-Object System.Drawing.Drawing2D.GraphicsPath
        $shape.AddArc(0, 0, $d, $d, 180, 90)
        $shape.AddArc($size - $d - 1, 0, $d, $d, 270, 90)
        $shape.AddArc($size - $d - 1, $size - $d - 1, $d, $d, 0, 90)
        $shape.AddArc(0, $size - $d - 1, $d, $d, 90, 90)
        $shape.CloseFigure()
        $g.FillPath($bg, $shape)

        $white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)
        $penW = [math]::Max(2, [int]($size * 0.05))
        $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), $penW
        $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
        $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round

        # cup body
        $cupX = [int]($size * 0.24)
        $cupY = [int]($size * 0.42)
        $cupW = [int]($size * 0.42)
        $cupH = [int]($size * 0.34)
        $rr = [int]($size * 0.09)
        $cup = New-Object System.Drawing.Drawing2D.GraphicsPath
        $cup.AddArc($cupX, $cupY, $rr * 2, $rr * 2, 180, 90)
        $cup.AddArc($cupX + $cupW - $rr * 2, $cupY, $rr * 2, $rr * 2, 270, 90)
        $cup.AddArc($cupX + $cupW - $rr * 2, $cupY + $cupH - $rr * 2, $rr * 2, $rr * 2, 0, 90)
        $cup.AddArc($cupX, $cupY + $cupH - $rr * 2, $rr * 2, $rr * 2, 90, 90)
        $cup.CloseFigure()
        $g.FillPath($white, $cup)

        # handle
        $hx = $cupX + $cupW - [int]($size * 0.02)
        $hy = $cupY + [int]($cupH * 0.22)
        $hw = [int]($size * 0.18)
        $g.DrawArc($pen, $hx, $hy, $hw, $hw, -90, 200)

        # steam
        $sx1 = $cupX + [int]($cupW * 0.30)
        $sx2 = $cupX + [int]($cupW * 0.68)
        $sy = $cupY - [int]($size * 0.04)
        $g.DrawArc($pen, $sx1 - [int]($size * 0.07), $sy - [int]($size * 0.12),
            [int]($size * 0.14), [int]($size * 0.14), 200, 140)
        $g.DrawArc($pen, $sx2 - [int]($size * 0.07), $sy - [int]($size * 0.12),
            [int]($size * 0.14), [int]($size * 0.14), 200, 140)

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
