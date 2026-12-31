package com.guesttally.app.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Fill
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.unit.dp
import com.guesttally.app.domain.MAX_SEATS
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

private fun path(data: String): Path = PathParser().parsePathString(data).toPath()
private val petal by lazy { path("M0 0C-9 -9 -8 -22 0 -32C8 -22 9 -9 0 0z") }
private val arch by lazy { path("M-13 0C-13 -17 13 -17 13 0M-5 0C-5 -7 5 -7 5 0") }

/** An alpona, the rice-paste circle drawn on floors for weddings and festivals. Decoration only. */
private fun DrawScope.alpona(center: Offset, radius: Float, color: Color) {
    val unit = radius / 150f
    fun ring(count: Int, distance: Float, size: Float, shape: Path, filled: Boolean = false) = repeat(count) { i ->
        withTransform({
            translate(center.x, center.y)
            rotate(360f / count * i, Offset.Zero)
            translate(0f, -distance * unit)
            scale(size * unit, size * unit, Offset.Zero)
        }) { drawPath(shape, color, style = if (filled) Fill else Stroke(2.2f / size, cap = StrokeCap.Round)) }
    }
    fun dots(count: Int, distance: Float) = repeat(count) { i ->
        val angle = 2 * PI * i / count
        drawCircle(color, 2.6f * unit, center + Offset(cos(angle).toFloat(), sin(angle).toFloat()) * distance * unit)
    }
    fun circle(r: Float) = drawCircle(color, r * unit, center, style = Stroke(2.2f * unit))
    drawCircle(color, 11 * unit, center)
    circle(17f)
    ring(8, 20f, 1f, petal)
    ring(8, 30f, .42f, petal, filled = true)
    circle(59f)
    circle(64f)
    ring(16, 69f, 1f, arch)
    dots(16, 88f)
    ring(16, 92f, .95f, petal)
    ring(16, 100f, .38f, petal, filled = true)
    circle(128f)
    dots(32, 137f)
}

@Composable
fun Alpona(modifier: Modifier = Modifier, color: Color = MaterialTheme.colorScheme.primary) {
    Canvas(modifier) { alpona(center, min(size.width, size.height) / 2, color) }
}

/** Draws the alpona off the top right corner and fades it out towards the text on the left. Large text reaches further, so then it is faint. */
fun Modifier.alponaCorner(color: Color): Modifier = this
    .graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }
    .drawWithCache {
        val fade = Brush.horizontalGradient(0.12f to Color.Transparent, 0.55f to Color.Black)
        onDrawBehind {
            alpona(Offset(size.width - 48.dp.toPx(), 78.dp.toPx()), 155.dp.toPx(), if (fontScale > 1.3f) color.copy(alpha = .15f) else color)
            drawRect(fade, blendMode = BlendMode.DstIn)
        }
    }

/** A round table seen from above, with one dot for each chair. */
@Composable
fun TableArt(people: Int, seats: Int, modifier: Modifier = Modifier) {
    val color = if (people > seats) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primary
    Canvas(modifier.size(92.dp)) {
        val r = size.minDimension / 2
        drawCircle(color.copy(alpha = if (people > 0) 1f else .35f), r * .54f)
        // Beyond 16 chairs the dots would touch, so they show the share that is taken instead.
        val dots = seats.coerceIn(1, min(MAX_SEATS, 16))
        val taken = if (people == 0) 0 else (people * dots / seats).coerceIn(1, dots)
        repeat(dots) { i ->
            val angle = 2 * PI * i / dots - PI / 2
            val at = center + Offset(cos(angle).toFloat(), sin(angle).toFloat()) * (r * .82f)
            drawCircle(color, r * .12f, at, style = if (i < taken) Fill else Stroke(1.5.dp.toPx()))
        }
    }
}
