package com.khatabondhu.mess.util

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast

/** All of these use system intents, so the app needs NO phone/SMS permissions. */
object Intents {
    private fun start(ctx: Context, intent: Intent, fail: String) {
        try {
            ctx.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (e: ActivityNotFoundException) {
            Toast.makeText(ctx, fail, Toast.LENGTH_SHORT).show()
        }
    }

    fun call(ctx: Context, phone: String) =
        start(ctx, Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + phone.trim())), "ফোন অ্যাপ পাওয়া যায়নি")

    fun sms(ctx: Context, phone: String, text: String) =
        start(
            ctx,
            Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + phone.trim())).putExtra("sms_body", text),
            "মেসেজ অ্যাপ পাওয়া যায়নি",
        )

    fun whatsapp(ctx: Context, phone: String, text: String) {
        val number = internationalBd(phone)
        start(
            ctx,
            Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/$number?text=" + Uri.encode(text))),
            "হোয়াটসঅ্যাপ পাওয়া যায়নি",
        )
    }

    fun share(ctx: Context, text: String, title: String = "শেয়ার করুন") {
        val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text)
        start(ctx, Intent.createChooser(send, title), "শেয়ার করার অ্যাপ পাওয়া যায়নি")
    }

    fun openUrl(ctx: Context, url: String) =
        start(ctx, Intent(Intent.ACTION_VIEW, Uri.parse(url)), "ব্রাউজার পাওয়া যায়নি")

    /** 01712345678 -> 8801712345678 */
    fun internationalBd(phone: String): String {
        val d = phone.map { if (it in '০'..'৯') '0' + (it - '০') else it }.filter { it.isDigit() }.joinToString("")
        return when {
            d.startsWith("880") -> d
            d.startsWith("0") && d.length == 11 -> "88$d"
            d.length == 10 && d.startsWith("1") -> "880$d"
            else -> d
        }
    }

    fun reminderText(name: String, dueText: String, shop: String, shopPhone: String): String = buildString {
        append("প্রিয় $name,\n")
        append(if (shop.isNotBlank()) "$shop-এ " else "")
        append("আপনার মোট বাকি $dueText।\n")
        append("সুবিধামতো সময়ে পরিশোধ করার অনুরোধ রইল। ধন্যবাদ।")
        if (shopPhone.isNotBlank()) append("\nযোগাযোগ: $shopPhone")
    }
}
