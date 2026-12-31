package com.guesttally.app

import android.app.Application
import com.guesttally.app.di.AppContainer

class GuestTallyApp : Application() {
    val container by lazy { AppContainer(this) }
}
