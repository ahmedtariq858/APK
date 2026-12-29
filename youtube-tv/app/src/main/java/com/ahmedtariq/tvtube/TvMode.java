package com.ahmedtariq.tvtube;

/** The kinds of TV the app can present itself as. YouTube shows its TV page only to TVs. */
enum TvMode {
    A("Mozilla/5.0 (PS4; Leanback Shell) Gecko/20100101 Firefox/65.0 "
            + "LeanbackShell/01.00.01.75 Sony PS4/ (PS4, , no, CH)"),
    B("Mozilla/5.0 (SMART-TV; LINUX; Tizen 5.0) AppleWebKit/537.36 (KHTML, like Gecko) "
            + "Version/5.0 TV Safari/537.36"),
    C("Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) "
            + "Chrome/53.0.2785.34 Safari/537.36 WebAppManager");

    final String userAgent;
    final String label;

    TvMode(String userAgent) {
        this.userAgent = userAgent;
        this.label = name();
    }

    static TvMode at(int index) {
        return values()[index >= 0 && index < values().length ? index : 0];
    }

    TvMode next() {
        return at(ordinal() + 1);
    }
}
