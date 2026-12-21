package com.khatabondhu.mess

import com.khatabondhu.mess.util.Fmt
import com.khatabondhu.mess.util.Intents
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class FormatTest {
    @Test fun moneyUsesBanglaDigitsAndLakhGrouping() {
        Fmt.bangla = true
        assertEquals("৳ ১২,৩৪,৫৬৭", Fmt.money(1234567_00))
        assertEquals("৳ ৯৯৯", Fmt.money(999_00))
        assertEquals("৳ ১,২৫০.৫০", Fmt.money(1250_50))
        assertEquals("৳ ০", Fmt.money(0))
    }

    @Test fun moneyEnglishDigits() {
        Fmt.bangla = false
        assertEquals("৳ 1,00,000", Fmt.money(100000_00))
        Fmt.bangla = true
    }

    @Test fun parseAmountAcceptsBanglaAndEnglish() {
        assertEquals(125050L, Fmt.parseAmount("১২৫০.৫"))
        assertEquals(125000L, Fmt.parseAmount("1,250"))
        assertEquals(1L, Fmt.parseAmount("0.01"))
        assertNull(Fmt.parseAmount(""))
        assertNull(Fmt.parseAmount("0"))
        assertNull(Fmt.parseAmount("-5"))
        assertNull(Fmt.parseAmount("abc"))
        assertNull(Fmt.parseAmount("1.2.3"))
    }

    @Test fun amountForEditRoundTrips() {
        assertEquals("1250", Fmt.amountForEdit(125000))
        assertEquals("12.05", Fmt.amountForEdit(1205))
        assertEquals(1205L, Fmt.parseAmount(Fmt.amountForEdit(1205)))
    }

    @Test fun bdPhoneToWhatsapp() {
        assertEquals("8801712345678", Intents.internationalBd("01712-345678"))
        assertEquals("8801712345678", Intents.internationalBd("+8801712345678"))
        assertEquals("8801712345678", Intents.internationalBd("০১৭১২৩৪৫৬৭৮"))
    }
}
