package com.floresops.peak

import android.net.Uri

/**
 * Balanced ad & tracker blocklist mirroring Peak Desktop's Shield list.
 * Skips main-frame navigations and site CDNs so logins, YouTube, and Facebook load cleanly.
 */
object AdBlockList {
    private val blockedHostSuffixes = listOf(
        "doubleclick.net",
        "googlesyndication.com",
        "googleadservices.com",
        "adservice.google.com",
        "scorecardresearch.com",
        "taboola.com",
        "outbrain.com",
        "adnxs.com",
        "criteo.com",
        "criteo.net",
        "pubmatic.com",
        "rubiconproject.com",
        "openx.net",
        "casalemedia.com",
        "moatads.com",
        "hotjar.com",
        "ads-twitter.com",
        "analytics.tiktok.com",
        "bat.bing.com",
        "quantserve.com",
        "zedo.com",
        "popads.net",
        "propellerads.net",
        "exoclick.com",
    )

    private val youtubeBlockedPaths = listOf(
        "/api/stats/ads",
        "/pagead/",
        "/ptracking",
        "/get_midroll_",
    )

    fun shouldBlock(uri: Uri?): Boolean {
        if (uri == null) return false
        val host = uri.host?.lowercase() ?: return false
        val path = uri.path ?: ""

        for (suffix in blockedHostSuffixes) {
            if (host == suffix || host.endsWith(".$suffix")) return true
        }

        if (host == "youtube.com" || host.endsWith(".youtube.com")) {
            for (prefix in youtubeBlockedPaths) {
                if (path.startsWith(prefix)) return true
            }
        }
        return false
    }

    const val YOUTUBE_SHIELD_JS = """
        (() => {
          if (window.__peakMobileShield) return;
          window.__peakMobileShield = true;
          const style = document.createElement('style');
          style.textContent = `
            ytm-promoted-sparkles-web-renderer,
            ytm-promoted-video-renderer,
            ytd-ad-slot-renderer,
            ytd-in-feed-ad-layout-renderer,
            .ytp-ad-overlay-container,
            .video-ads.ytp-ad-module,
            #masthead-ad,
            #player-ads {
              display: none !important;
            }
          `;
          (document.head || document.documentElement).appendChild(style);
          setInterval(() => {
            const skip = document.querySelector(
              '.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button, button[aria-label*="Skip ad" i]'
            );
            if (skip && skip.offsetParent !== null) skip.click();
          }, 400);
        })();
    """
}
