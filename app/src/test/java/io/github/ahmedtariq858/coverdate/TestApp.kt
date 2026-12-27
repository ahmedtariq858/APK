package io.github.ahmedtariq858.coverdate

/** The real app without its background jobs, so tests control when things run. */
class TestApp : CoverDateApp() {
    override fun startBackgroundWork() = Unit
}
