# Desenha o logotipo do Finax Vision e grava executavel\icone.ico (entradas PNG de 16 a 256 px).
# Mesmo desenho do SVG do menu lateral (client/src/App.jsx): degradê ciano -> azul -> índigo,
# cantos de foco, olho geométrico e gráfico subindo dentro da íris.
# Em 16 e 24 px sai a versão simplificada (sem os cantos), a mesma do ícone da aba (client/index.html).
# Uso: powershell -NoProfile -ExecutionPolicy Bypass -File gerar-icone.ps1 [-previa arquivo.png]
param([string]$saida = (Join-Path $PSScriptRoot 'icone.ico'), [string]$previa)
Add-Type -AssemblyName System.Drawing

function Cor([string]$hex, [int]$alfa = 255) {
  $v = [Convert]::ToInt32($hex.TrimStart('#'), 16)
  [System.Drawing.Color]::FromArgb($alfa, ($v -shr 16) -band 255, ($v -shr 8) -band 255, $v -band 255)
}

function Novo-Desenho([int]$tam) {
  $bmp = New-Object System.Drawing.Bitmap $tam, $tam, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)
  $k = $tam / 32.0
  $P = { param($x, $y) New-Object System.Drawing.PointF ([single]($x * $k)), ([single]($y * $k)) }
  $simples = $tam -le 24

  # fundo: quadrado arredondado (raio 8 de 32) com degradê diagonal
  $r = 8 * $k; $d = 2 * $r; $w = $tam - 0.01
  $q = New-Object System.Drawing.Drawing2D.GraphicsPath
  $q.AddArc(0, 0, $d, $d, 180, 90); $q.AddArc($w - $d, 0, $d, $d, 270, 90)
  $q.AddArc($w - $d, $w - $d, $d, $d, 0, 90); $q.AddArc(0, $w - $d, $d, $d, 90, 90); $q.CloseFigure()
  $deg = New-Object System.Drawing.Drawing2D.LinearGradientBrush (& $P 0 0), (& $P 32 32), (Cor '#22D3EE'), (Cor '#4338CA')
  $mistura = New-Object System.Drawing.Drawing2D.ColorBlend 3
  $mistura.Colors = @((Cor '#22D3EE'), (Cor '#2563EB'), (Cor '#4338CA'))
  $mistura.Positions = @([single]0, [single]0.45, [single]1)
  $deg.InterpolationColors = $mistura
  $g.FillPath($deg, $q)

  # cantos de foco (só a partir de 32 px)
  if (-not $simples) {
    $canto = New-Object System.Drawing.Pen (Cor '#FFFFFF' 179), ([single](1.6 * $k))
    $canto.StartCap = $canto.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $canto.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
    $a = 3 * $k
    foreach ($c in @(@(5.5, 10, 5.5, 7, 5.5, 5.5, 180, 7, 5.5, 10, 5.5), @(22, 5.5, 25, 5.5, 23.5, 5.5, 270, 26.5, 7, 26.5, 10),
                     @(26.5, 22, 26.5, 25, 23.5, 23.5, 0, 25, 26.5, 22, 26.5), @(10, 26.5, 7, 26.5, 5.5, 23.5, 90, 5.5, 25, 5.5, 22))) {
      $cp = New-Object System.Drawing.Drawing2D.GraphicsPath
      $cp.AddLine((& $P $c[0] $c[1]), (& $P $c[2] $c[3]))
      $cp.AddArc([single]($c[4] * $k), [single]($c[5] * $k), [single]$a, [single]$a, [single]$c[6], [single]90)
      $cp.AddLine((& $P $c[7] $c[8]), (& $P $c[9] $c[10]))
      $g.DrawPath($canto, $cp)
    }
  }

  # olho geométrico (duas curvas quadráticas, convertidas para Bézier cúbica)
  if ($simples) { $x0 = 4.5; $x1 = 27.5; $topo = 3.5; $base = 28.5; $esp = 2.2; $ri = 5.2 }
  else { $x0 = 6; $x1 = 26; $topo = 5; $base = 27; $esp = 2; $ri = 4.6 }
  $olho = New-Object System.Drawing.Drawing2D.GraphicsPath
  $c1x = $x0 + 2 / 3 * (16 - $x0); $c2x = $x1 + 2 / 3 * (16 - $x1)
  $ct = 16 + 2 / 3 * ($topo - 16); $cb = 16 + 2 / 3 * ($base - 16)
  $olho.AddBezier((& $P $x0 16), (& $P $c1x $ct), (& $P $c2x $ct), (& $P $x1 16))
  $olho.AddBezier((& $P $x1 16), (& $P $c2x $cb), (& $P $c1x $cb), (& $P $x0 16))
  $olho.CloseFigure()
  $traco = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), ([single]([Math]::Max(1.3, $esp * $k)))
  $traco.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $g.DrawPath($traco, $olho)

  # íris branca com o gráfico subindo
  $g.FillEllipse([System.Drawing.Brushes]::White, [single]((16 - $ri) * $k), [single]((16 - $ri) * $k), [single](2 * $ri * $k), [single](2 * $ri * $k))
  if ($simples) { $pts = @(13.2, 18.2, 15.1, 16.3, 16.5, 17.5, 19.1, 14.7); $eg = 1.5 } else { $pts = @(13.6, 17.6, 15.2, 16.0, 16.4, 17.0, 18.6, 14.6); $eg = 1.4 }
  $linha = New-Object System.Drawing.Pen (Cor '#1D4ED8'), ([single]([Math]::Max(1.1, $eg * $k)))
  $linha.StartCap = $linha.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $linha.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $g.DrawLines($linha, [System.Drawing.PointF[]]@((& $P $pts[0] $pts[1]), (& $P $pts[2] $pts[3]), (& $P $pts[4] $pts[5]), (& $P $pts[6] $pts[7])))

  $g.Dispose()
  return $bmp
}

$tamanhos = 16, 24, 32, 48, 64, 128, 256
$pngs = @()
foreach ($t in $tamanhos) {
  $bmp = Novo-Desenho $t
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  if ($previa -and $t -eq 256) { $bmp.Save($previa, [System.Drawing.Imaging.ImageFormat]::Png) }
  $bmp.Dispose()
  $pngs += , $ms.ToArray()
}

# arquivo .ico: cabeçalho + diretório + imagens PNG
$fs = [System.IO.File]::Create($saida)
$bw = New-Object System.IO.BinaryWriter $fs
$bw.Write([UInt16]0); $bw.Write([UInt16]1); $bw.Write([UInt16]$tamanhos.Count)
$deslocamento = 6 + 16 * $tamanhos.Count
for ($i = 0; $i -lt $tamanhos.Count; $i++) {
  $t = $tamanhos[$i]; $dim = if ($t -ge 256) { 0 } else { $t }
  $bw.Write([byte]$dim); $bw.Write([byte]$dim); $bw.Write([byte]0); $bw.Write([byte]0)
  $bw.Write([UInt16]1); $bw.Write([UInt16]32)
  $bw.Write([UInt32]$pngs[$i].Length); $bw.Write([UInt32]$deslocamento)
  $deslocamento += $pngs[$i].Length
}
foreach ($p in $pngs) { $bw.Write($p) }
$bw.Close()
"icone gravado: $saida ($((Get-Item $saida).Length) bytes, $($tamanhos.Count) tamanhos)"
