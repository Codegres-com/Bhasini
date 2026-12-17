package com.codegres.bhasini.keyboard

import android.content.Context
import android.content.res.Configuration
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.drawable.Drawable
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.AttributeSet
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.accessibility.AccessibilityNodeInfoCompat
import androidx.customview.widget.ExploreByTouchHelper
import com.codegres.bhasini.R
import com.codegres.bhasini.engine.InputMethod
import com.codegres.bhasini.engine.TypingSession

/** Draws the keys and reports touches. The layout follows the [TypingSession]'s language and method. */
class KeyboardView @JvmOverloads constructor(context: Context, attrs: AttributeSet? = null) : View(context, attrs) {

    enum class Action { SHIFT, BACKSPACE, ENTER, SPACE, SYMBOLS, MORE_SYMBOLS, LETTERS, TOGGLE_ENGLISH }

    interface Listener {
        fun onKey(key: Char, symbol: Boolean)
        fun onAction(action: Action)
        fun onChooseLanguage()
    }

    private enum class Page { LETTERS, SYMBOLS, MORE_SYMBOLS }
    private enum class Shift { OFF, ONCE, LOCKED }

    private class Key(
        val rect: RectF,
        val char: Char? = null,
        val action: Action? = null,
        val label: String = "",
        val hint: String = "",
        val icon: Drawable? = null,
    )

    var listener: Listener? = null

    private var session = TypingSession()
    private var page = Page.LETTERS
    private var shift = Shift.OFF
    private var lastShiftTap = 0L
    private var keys: List<Key> = emptyList()

    private var pressed: Key? = null
    private var pointerId = -1
    private val handler = Handler(Looper.getMainLooper())

    private val dp = resources.displayMetrics.density
    private val background = Paint(Paint.ANTI_ALIAS_FLAG)
    private val text = Paint(Paint.ANTI_ALIAS_FLAG).apply { textAlign = Paint.Align.CENTER }
    private fun color(id: Int) = ContextCompat.getColor(context, id)
    private val keyColor = color(R.color.kb_key)
    private val specialColor = color(R.color.kb_key_special)
    private val pressedColor = color(R.color.kb_key_pressed)
    private val accentColor = color(R.color.kb_accent)
    private val textColor = color(R.color.kb_text)
    private val hintColor = color(R.color.kb_hint)

    private val touchHelper = TouchHelper()

    init {
        ViewCompat.setAccessibilityDelegate(this, touchHelper)
    }

    /** Call after the session's language, method or digits changed. */
    fun show(session: TypingSession, numeric: Boolean = false) {
        this.session = session
        page = if (numeric) Page.SYMBOLS else Page.LETTERS
        shift = Shift.OFF
        cancelPress()
        rebuild()
        requestLayout()
    }

    // ---- Layout ----

    private val inscript get() = session.method == InputMethod.INSCRIPT
    private val shifted get() = shift != Shift.OFF

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        val landscape = resources.configuration.orientation == Configuration.ORIENTATION_LANDSCAPE
        // Five InScript rows take the same height as four phonetic ones, so the keyboard does not jump.
        val height = (if (landscape) 168 else 224) * dp
        setMeasuredDimension(MeasureSpec.getSize(widthMeasureSpec), height.toInt())
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) = rebuild()

    /** A key before it is placed: its relative width and how to create it. */
    private class Slot(val weight: Float, val create: (RectF) -> Key)

    private fun chars(lower: String, upper: String = lower) = lower.indices.map { i ->
        val c = if (shifted) upper[i] else lower[i]
        Slot(1f) { rect -> charKey(rect, c) }
    }

    private fun charKey(rect: RectF, c: Char): Key {
        val symbol = page != Page.LETTERS
        if (session.method == InputMethod.PHONETIC && c.isLetter()) {
            return Key(rect, char = c, label = c.toString(), hint = session.language.phonetic.sample(c.toString()).orEmpty())
        }
        return Key(rect, char = c, label = onDottedCircle(session.preview(c, symbol)))
    }

    private fun action(weight: Float, action: Action, label: String = "", icon: Int = 0) = Slot(weight) { rect ->
        Key(rect, action = action, label = label, icon = if (icon == 0) null else ContextCompat.getDrawable(context, icon))
    }

    private fun rows(): List<List<Slot>> {
        val shiftIcon = when (shift) {
            Shift.OFF -> R.drawable.ic_shift
            Shift.ONCE -> R.drawable.ic_shift_on
            Shift.LOCKED -> R.drawable.ic_shift_lock
        }
        val shiftKey = action(if (inscript) 1.25f else 1.5f, Action.SHIFT, icon = shiftIcon)
        val backspace = action(if (inscript && page == Page.LETTERS) 1.25f else 1.5f, Action.BACKSPACE, icon = R.drawable.ic_backspace)
        val enter = action(1.5f, Action.ENTER, icon = R.drawable.ic_enter)
        val toggle = action(1.3f, Action.TOGGLE_ENGLISH, label = if (session.method == InputMethod.ENGLISH) "ABC" else firstLetter())
        val space = { weight: Float ->
            action(weight, Action.SPACE, label = if (session.method == InputMethod.ENGLISH) "English" else session.language.nativeName)
        }

        return when (page) {
            Page.LETTERS -> if (inscript) {
                listOf(
                    chars("`1234567890-=", "~!@#$%^&*()_+"),
                    chars("qwertyuiop[]", "QWERTYUIOP{}"),
                    chars("asdfghjkl;'\\", "ASDFGHJKL:\"|"),
                    listOf(shiftKey) + chars("zxcvbnm,./", "ZXCVBNM<>?") + backspace,
                    listOf(action(1.5f, Action.SYMBOLS, "?123"), toggle, space(8.7f), enter),
                )
            } else {
                listOf(
                    chars("qwertyuiop", "QWERTYUIOP"),
                    chars("asdfghjkl", "ASDFGHJKL"),
                    listOf(shiftKey) + chars("zxcvbnm", "ZXCVBNM") + backspace,
                    listOf(action(1.5f, Action.SYMBOLS, "?123"), toggle) + chars(",") + space(3.7f) + chars(".") + enter,
                )
            }
            Page.SYMBOLS -> listOf(
                chars("1234567890"),
                chars("@#₹_&-+()/"),
                listOf(action(1.5f, Action.MORE_SYMBOLS, "=\\<")) + chars("*\"':;!?") + backspace,
                listOf(action(1.5f, Action.LETTERS, "ABC"), toggle) + chars(",") + space(3.7f) + chars(".") + enter,
            )
            Page.MORE_SYMBOLS -> listOf(
                chars("~`|^=°×÷{}"),
                chars("\\©®™[]<>$€"),
                listOf(action(1.5f, Action.SYMBOLS, "?123")) + chars("।॥%•…“”") + backspace,
                listOf(action(1.5f, Action.LETTERS, "ABC"), toggle) + chars(",") + space(3.7f) + chars(".") + enter,
            )
        }
    }

    private fun firstLetter(): String = session.language.nativeName.let { it.substring(0, it.offsetByCodePoints(0, 1)) }

    private fun onDottedCircle(s: String): String {
        val first = s.firstOrNull() ?: return s
        val mark = when (Character.getType(first).toByte()) {
            Character.NON_SPACING_MARK, Character.COMBINING_SPACING_MARK, Character.ENCLOSING_MARK -> true
            else -> false
        }
        return if (mark) "◌$s" else s
    }

    private fun rebuild() {
        if (width == 0) return
        val rows = rows()
        val rowHeight = (height - 4 * dp) / rows.size
        val unit = width / rows.maxOf { row -> row.sumOf { it.weight.toDouble() } }.toFloat()
        keys = rows.flatMapIndexed { r, row ->
            // Shorter rows are centred, as on a physical keyboard.
            var x = (width - row.sumOf { it.weight.toDouble() }.toFloat() * unit) / 2
            row.map { slot ->
                val rect = RectF(x, r * rowHeight, x + slot.weight * unit, (r + 1) * rowHeight)
                x = rect.right
                slot.create(rect)
            }
        }
        touchHelper.invalidateRoot()
        invalidate()
    }

    // ---- Drawing ----

    override fun onDraw(canvas: Canvas) {
        val gap = (if (inscript && page == Page.LETTERS) 1.5f else 2.5f) * dp
        val rect = RectF()
        for (key in keys) {
            rect.set(key.rect)
            rect.inset(gap, 2.5f * dp)
            background.color = when {
                key === pressed -> pressedColor
                key.action == Action.ENTER -> accentColor
                key.action == null || key.action == Action.SPACE -> keyColor
                else -> specialColor
            }
            canvas.drawRoundRect(rect, 6 * dp, 6 * dp, background)

            key.icon?.let { icon ->
                val half = (11 * dp).toInt()
                val cx = rect.centerX().toInt()
                val cy = rect.centerY().toInt()
                icon.setBounds(cx - half, cy - half, cx + half, cy + half)
                icon.draw(canvas)
            }

            val small = key.action != null
            if (key.hint.isEmpty()) {
                drawLabel(canvas, key.label, rect.centerX(), rect.centerY(), rect.width(), if (small) 15f else 21f, textColor)
            } else {
                drawLabel(canvas, key.label, rect.centerX(), rect.top + rect.height() * .36f, rect.width(), 20f, textColor)
                drawLabel(canvas, key.hint, rect.centerX(), rect.top + rect.height() * .76f, rect.width(), 13f, hintColor)
            }
        }
    }

    private fun drawLabel(canvas: Canvas, label: String, cx: Float, cy: Float, width: Float, size: Float, color: Int) {
        if (label.isEmpty()) return
        text.color = color
        text.textSize = size * dp
        val room = width - 4 * dp
        val measured = text.measureText(label)
        if (measured > room) text.textSize *= room / measured
        canvas.drawText(label, cx, cy - (text.ascent() + text.descent()) / 2, text)
    }

    // ---- Touch ----

    private fun keyAt(x: Float, y: Float): Key? {
        val row = keys.filter { y >= it.rect.top && y < it.rect.bottom }
        // The margins beside a centred row belong to its outer keys.
        return row.firstOrNull { x < it.rect.right } ?: row.lastOrNull()
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN, MotionEvent.ACTION_POINTER_DOWN -> {
                // Fast typing: the next finger lands before the previous one lifts.
                release()
                pointerId = event.getPointerId(event.actionIndex)
                press(keyAt(event.getX(event.actionIndex), event.getY(event.actionIndex)))
            }
            MotionEvent.ACTION_MOVE -> {
                val index = event.findPointerIndex(pointerId)
                val current = pressed
                if (index >= 0 && current != null && current.action != Action.BACKSPACE) {
                    val key = keyAt(event.getX(index), event.getY(index))
                    if (key != null && key !== current) {
                        handler.removeCallbacksAndMessages(null)
                        pressed = key
                        invalidate()
                    }
                }
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_POINTER_UP ->
                if (event.getPointerId(event.actionIndex) == pointerId) release()
            MotionEvent.ACTION_CANCEL -> cancelPress()
        }
        return true
    }

    private fun press(key: Key?) {
        pressed = key ?: return
        performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
        when (key.action) {
            Action.BACKSPACE -> {
                fire(key)
                repeatBackspace(key, ViewConfiguration.getLongPressTimeout().toLong())
            }
            Action.TOGGLE_ENGLISH -> handler.postDelayed({
                cancelPress()
                performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
                listener?.onChooseLanguage()
            }, ViewConfiguration.getLongPressTimeout().toLong())
            else -> Unit
        }
        invalidate()
    }

    private fun repeatBackspace(key: Key, delay: Long) {
        handler.postDelayed({
            fire(key)
            repeatBackspace(key, 50)
        }, delay)
    }

    private fun release() {
        val key = pressed
        cancelPress()
        if (key != null && key.action != Action.BACKSPACE) fire(key)
    }

    private fun cancelPress() {
        handler.removeCallbacksAndMessages(null)
        pressed = null
        pointerId = -1
        invalidate()
    }

    private fun fire(key: Key) {
        when (key.action) {
            null -> {
                listener?.onKey(key.char!!, symbol = page != Page.LETTERS)
                if (shift == Shift.ONCE) setShift(Shift.OFF)
            }
            Action.SHIFT -> {
                val now = System.currentTimeMillis()
                val doubleTap = now - lastShiftTap < ViewConfiguration.getDoubleTapTimeout()
                lastShiftTap = now
                setShift(
                    when {
                        doubleTap && shift == Shift.ONCE -> Shift.LOCKED
                        shift == Shift.OFF -> Shift.ONCE
                        else -> Shift.OFF
                    },
                )
            }
            Action.SYMBOLS -> showPage(Page.SYMBOLS)
            Action.MORE_SYMBOLS -> showPage(Page.MORE_SYMBOLS)
            Action.LETTERS -> showPage(Page.LETTERS)
            else -> listener?.onAction(key.action)
        }
    }

    private fun setShift(value: Shift) {
        shift = value
        rebuild()
    }

    private fun showPage(value: Page) {
        page = value
        shift = Shift.OFF
        rebuild()
    }

    override fun onDetachedFromWindow() {
        cancelPress()
        super.onDetachedFromWindow()
    }

    // ---- TalkBack: every key is its own button ----

    override fun dispatchHoverEvent(event: MotionEvent) = touchHelper.dispatchHoverEvent(event) || super.dispatchHoverEvent(event)

    private inner class TouchHelper : ExploreByTouchHelper(this) {
        override fun getVirtualViewAt(x: Float, y: Float) = keyAt(x, y)?.let(keys::indexOf) ?: INVALID_ID

        override fun getVisibleVirtualViews(ids: MutableList<Int>) {
            ids.addAll(keys.indices)
        }

        override fun onPopulateNodeForVirtualView(id: Int, node: AccessibilityNodeInfoCompat) {
            val key = keys.getOrNull(id)
            node.className = "android.widget.Button"
            node.contentDescription = key?.let(::describe).orEmpty().ifEmpty { " " }
            val bounds = Rect(0, 0, 1, 1)
            key?.rect?.round(bounds)
            @Suppress("DEPRECATION")
            node.setBoundsInParent(bounds)
            node.addAction(AccessibilityNodeInfoCompat.ACTION_CLICK)
        }

        override fun onPerformActionForVirtualView(id: Int, action: Int, arguments: Bundle?): Boolean {
            if (action != AccessibilityNodeInfoCompat.ACTION_CLICK) return false
            fire(keys.getOrNull(id) ?: return false)
            return true
        }
    }

    private fun describe(key: Key): String = when (key.action) {
        null -> if (key.hint.isEmpty()) key.label else "${key.label}, ${key.hint}"
        Action.SHIFT -> context.getString(R.string.key_shift)
        Action.BACKSPACE -> context.getString(R.string.key_backspace)
        Action.ENTER -> context.getString(R.string.key_enter)
        Action.SPACE -> context.getString(R.string.key_space)
        Action.SYMBOLS -> context.getString(R.string.key_symbols)
        Action.MORE_SYMBOLS -> context.getString(R.string.key_more_symbols)
        Action.LETTERS -> context.getString(R.string.key_letters)
        Action.TOGGLE_ENGLISH -> context.getString(R.string.key_toggle, session.language.name)
    }
}
