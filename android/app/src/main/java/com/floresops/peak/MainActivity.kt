package com.floresops.peak

import android.Manifest
import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.net.http.SslError
import android.os.Bundle
import android.os.Environment
import android.view.KeyEvent
import android.view.View
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.webkit.CookieManager
import android.webkit.GeolocationPermissions
import android.webkit.PermissionRequest
import android.webkit.SslErrorHandler
import android.webkit.URLUtil
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.PopupMenu
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import java.io.ByteArrayInputStream
import java.net.URLEncoder

data class BrowserTab(
    val id: Long,
    var url: String,
    var title: String = "New Tab",
    var keepAwake: Boolean = false,
    var desktopMode: Boolean = false,
    var webView: WebView? = null,
)

class MainActivity : AppCompatActivity() {

    private lateinit var browserRoot: View
    private lateinit var addressInput: EditText
    private lateinit var btnShield: Button
    private lateinit var btnMenu: ImageButton
    private lateinit var pageProgress: ProgressBar
    private lateinit var swipeRefresh: SwipeRefreshLayout
    private lateinit var webContainer: FrameLayout
    private lateinit var fullscreenContainer: FrameLayout
    private lateinit var btnBack: Button
    private lateinit var btnForward: Button
    private lateinit var btnBookmarks: Button
    private lateinit var btnTabs: View
    private lateinit var tabCountBadge: TextView
    private lateinit var btnNewTab: Button

    private val tabs = mutableListOf<BrowserTab>()
    private var activeTabId: Long = -1L
    private var tabSeq: Long = 1L

    private var shieldEnabled: Boolean = true
    private var blockedCount: Int = 0

    private var customFullscreenView: View? = null
    private var customViewCallback: WebChromeClient.CustomViewCallback? = null

    private var pendingWebPermission: PermissionRequest? = null
    private var pendingGeoOrigin: String? = null
    private var pendingGeoCallback: GeolocationPermissions.Callback? = null

    private val mediaPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        val req = pendingWebPermission ?: return@registerForActivityResult
        pendingWebPermission = null
        val grantedResources = req.resources.filter { res ->
            when (res) {
                PermissionRequest.RESOURCE_VIDEO_CAPTURE -> results[Manifest.permission.CAMERA] == true
                PermissionRequest.RESOURCE_AUDIO_CAPTURE -> results[Manifest.permission.RECORD_AUDIO] == true
                else -> false
            }
        }.toTypedArray()
        if (grantedResources.isNotEmpty()) req.grant(grantedResources) else req.deny()
    }

    private val locationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        val cb = pendingGeoCallback
        val origin = pendingGeoOrigin
        pendingGeoCallback = null
        pendingGeoOrigin = null
        if (cb != null && origin != null) {
            cb.invoke(origin, granted, false)
        }
    }

    private val prefs by lazy { getSharedPreferences("peak_android_prefs", Context.MODE_PRIVATE) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        shieldEnabled = prefs.getBoolean("shield_enabled", true)

        browserRoot = findViewById(R.id.browserRoot)
        addressInput = findViewById(R.id.addressInput)
        btnShield = findViewById(R.id.btnShield)
        btnMenu = findViewById(R.id.btnMenu)
        pageProgress = findViewById(R.id.pageProgress)
        swipeRefresh = findViewById(R.id.swipeRefresh)
        webContainer = findViewById(R.id.webContainer)
        fullscreenContainer = findViewById(R.id.fullscreenContainer)
        btnBack = findViewById(R.id.btnBack)
        btnForward = findViewById(R.id.btnForward)
        btnBookmarks = findViewById(R.id.btnBookmarks)
        btnTabs = findViewById(R.id.btnTabs)
        tabCountBadge = findViewById(R.id.tabCountBadge)
        btnNewTab = findViewById(R.id.btnNewTab)

        setupControls()
        setupBackNavigation()

        val incomingUrl = extractSafeUrl(intent)
        openNewTab(incomingUrl ?: getString(R.string.default_home_url))
        updateShieldUi()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val incomingUrl = extractSafeUrl(intent)
        if (incomingUrl != null) {
            openNewTab(incomingUrl)
        }
    }

    private fun extractSafeUrl(intent: Intent?): String? {
        val data = intent?.data ?: return null
        val scheme = data.scheme?.lowercase() ?: return null
        return if (scheme == "http" || scheme == "https") data.toString() else null
    }

    private fun setupControls() {
        addressInput.setOnEditorActionListener { _, actionId, event ->
            val isGo = actionId == EditorInfo.IME_ACTION_GO ||
                actionId == EditorInfo.IME_ACTION_DONE ||
                (event != null && event.keyCode == KeyEvent.KEYCODE_ENTER && event.action == KeyEvent.ACTION_DOWN)
            if (isGo) {
                navigateInput(addressInput.text.toString())
                hideKeyboard()
                true
            } else {
                false
            }
        }

        btnShield.setOnClickListener {
            shieldEnabled = !shieldEnabled
            prefs.edit().putBoolean("shield_enabled", shieldEnabled).apply()
            updateShieldUi()
            Toast.makeText(
                this,
                if (shieldEnabled) "Peak Shield ON (ad & tracker blocking)" else "Peak Shield paused",
                Toast.LENGTH_SHORT
            ).show()
            activeTab()?.webView?.reload()
        }

        btnMenu.setOnClickListener { showOverflowMenu() }
        btnBack.setOnClickListener { activeTab()?.webView?.takeIf { it.canGoBack() }?.goBack() }
        btnForward.setOnClickListener { activeTab()?.webView?.takeIf { it.canGoForward() }?.goForward() }
        btnBookmarks.setOnClickListener { showBookmarksDialog() }
        btnTabs.setOnClickListener { showTabsDialog() }
        btnNewTab.setOnClickListener { openNewTab(getString(R.string.default_home_url)) }

        swipeRefresh.setColorSchemeColors(ContextCompat.getColor(this, R.color.peak_accent))
        swipeRefresh.setOnRefreshListener {
            val wv = activeTab()?.webView
            if (wv != null) {
                wv.reload()
            } else {
                swipeRefresh.isRefreshing = false
            }
        }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (customFullscreenView != null) {
                    hideFullscreenView()
                    return
                }
                val tab = activeTab()
                if (tab?.webView?.canGoBack() == true) {
                    tab.webView?.goBack()
                    return
                }
                if (tabs.size > 1 && tab != null) {
                    closeTab(tab.id)
                    return
                }
                isEnabled = false
                onBackPressedDispatcher.onBackPressed()
            }
        })
    }

    private fun normalizeInputToUrl(raw: String): String {
        val trimmed = raw.trim()
        if (trimmed.isEmpty()) return getString(R.string.default_home_url)
        if (trimmed.startsWith("http://", true) || trimmed.startsWith("https://", true)) {
            return trimmed
        }
        val looksLikeDomain = !trimmed.contains(" ") && trimmed.contains(".")
        return if (looksLikeDomain) {
            "https://$trimmed"
        } else {
            "https://www.google.com/search?q=${URLEncoder.encode(trimmed, "UTF-8")}"
        }
    }

    private fun navigateInput(raw: String) {
        val target = normalizeInputToUrl(raw)
        val tab = activeTab() ?: return
        tab.url = target
        ensureWebView(tab).loadUrl(target)
    }

    private fun activeTab(): BrowserTab? = tabs.find { it.id == activeTabId }

    private fun openNewTab(url: String) {
        val tab = BrowserTab(id = tabSeq++, url = url, title = "Loading…")
        tabs.add(tab)
        switchToTab(tab.id)
    }

    private fun switchToTab(tabId: Long) {
        val next = tabs.find { it.id == tabId } ?: return
        activeTabId = next.id

        // Sleep (destroy WebView) for inactive tabs unless marked Keep Awake to save phone RAM
        for (t in tabs) {
            if (t.id == next.id) {
                val wv = ensureWebView(t)
                if (wv.parent == null) {
                    webContainer.addView(
                        wv,
                        FrameLayout.LayoutParams(
                            FrameLayout.LayoutParams.MATCH_PARENT,
                            FrameLayout.LayoutParams.MATCH_PARENT
                        )
                    )
                }
                wv.visibility = View.VISIBLE
                wv.onResume()
                if (wv.url.isNullOrBlank()) {
                    wv.loadUrl(t.url)
                }
            } else {
                val wv = t.webView
                if (wv != null) {
                    if (t.keepAwake) {
                        wv.visibility = View.GONE
                    } else {
                        t.url = wv.url ?: t.url
                        t.title = wv.title ?: t.title
                        wv.stopLoading()
                        webContainer.removeView(wv)
                        wv.destroy()
                        t.webView = null
                    }
                }
            }
        }

        addressInput.setText(next.url)
        updateNavButtons()
        updateTabBadge()
    }

    private fun closeTab(tabId: Long) {
        val idx = tabs.indexOfFirst { it.id == tabId }
        if (idx == -1) return
        val removed = tabs.removeAt(idx)
        removed.webView?.let { wv ->
            wv.stopLoading()
            webContainer.removeView(wv)
            wv.destroy()
        }
        removed.webView = null

        if (tabs.isEmpty()) {
            openNewTab(getString(R.string.default_home_url))
            return
        }
        if (activeTabId == tabId) {
            val nextIdx = (idx - 1).coerceAtLeast(0)
            switchToTab(tabs[nextIdx].id)
        } else {
            updateTabBadge()
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun ensureWebView(tab: BrowserTab): WebView {
        tab.webView?.let { return it }

        val wv = WebView(this)
        val settings = wv.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.loadWithOverviewMode = true
        settings.useWideViewPort = true
        settings.setSupportZoom(true)
        settings.builtInZoomControls = true
        settings.displayZoomControls = false
        settings.mediaPlaybackRequiresUserGesture = false
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE

        // Safe-by-default hardening
        settings.allowFileAccess = false
        settings.allowContentAccess = false
        @Suppress("DEPRECATION")
        settings.allowFileAccessFromFileURLs = false
        @Suppress("DEPRECATION")
        settings.allowUniversalAccessFromFileURLs = false

        applyUserAgent(wv, tab.desktopMode)

        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(wv, true)

        wv.setOnScrollChangeListener { _, _, scrollY, _, _ ->
            if (tab.id == activeTabId) {
                swipeRefresh.isEnabled = scrollY == 0
            }
        }

        wv.setDownloadListener { url, userAgent, contentDisposition, mimeType, _ ->
            if (!url.startsWith("http://", true) && !url.startsWith("https://", true)) return@setDownloadListener
            try {
                val request = DownloadManager.Request(Uri.parse(url))
                request.setMimeType(mimeType)
                val cookies = CookieManager.getInstance().getCookie(url)
                if (!cookies.isNullOrBlank()) request.addRequestHeader("cookie", cookies)
                request.addRequestHeader("User-Agent", userAgent)
                val fileName = URLUtil.guessFileName(url, contentDisposition, mimeType)
                request.setTitle(fileName)
                request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
                val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
                dm.enqueue(request)
                Toast.makeText(this, "Downloading $fileName…", Toast.LENGTH_SHORT).show()
            } catch (e: Exception) {
                Toast.makeText(this, "Download failed: ${e.message}", Toast.LENGTH_SHORT).show()
            }
        }

        wv.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest?
            ): WebResourceResponse? {
                if (shieldEnabled && request != null && !request.isForMainFrame) {
                    if (AdBlockList.shouldBlock(request.url)) {
                        blockedCount += 1
                        runOnUiThread { updateShieldUi() }
                        return WebResourceResponse("text/plain", "utf-8", ByteArrayInputStream(ByteArray(0)))
                    }
                }
                return super.shouldInterceptRequest(view, request)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return false
                val scheme = uri.scheme?.lowercase() ?: return true
                if (scheme == "http" || scheme == "https") return false
                return true
            }

            override fun onPageStarted(view: WebView?, url: String?, favicon: android.graphics.Bitmap?) {
                if (!url.isNullOrBlank()) {
                    tab.url = url
                    if (tab.id == activeTabId && !addressInput.hasFocus()) {
                        addressInput.setText(url)
                    }
                }
                if (tab.id == activeTabId) {
                    pageProgress.visibility = View.VISIBLE
                    updateNavButtons()
                }
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                if (!url.isNullOrBlank()) tab.url = url
                if (tab.id == activeTabId) {
                    swipeRefresh.isRefreshing = false
                    pageProgress.visibility = View.GONE
                    updateNavButtons()
                }
                if (shieldEnabled && url != null && url.contains("youtube.com", true)) {
                    view?.evaluateJavascript(AdBlockList.YOUTUBE_SHIELD_JS, null)
                }
            }

            override fun onReceivedSslError(
                view: WebView?,
                handler: SslErrorHandler?,
                error: SslError?
            ) {
                handler?.cancel()
            }
        }

        wv.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                if (tab.id == activeTabId) {
                    pageProgress.progress = newProgress
                    pageProgress.visibility = if (newProgress in 1..99) View.VISIBLE else View.GONE
                }
            }

            override fun onReceivedTitle(view: WebView?, title: String?) {
                if (!title.isNullOrBlank()) tab.title = title
            }

            override fun onPermissionRequest(request: PermissionRequest?) {
                if (request == null) return
                val host = request.origin?.host ?: "This site"
                val label = request.resources.joinToString(", ") { res ->
                    when (res) {
                        PermissionRequest.RESOURCE_VIDEO_CAPTURE -> "Camera"
                        PermissionRequest.RESOURCE_AUDIO_CAPTURE -> "Microphone"
                        else -> "Device access"
                    }
                }
                runOnUiThread {
                    AlertDialog.Builder(this@MainActivity)
                        .setTitle("Site Permission Request")
                        .setMessage("$host wants to use your $label.")
                        .setPositiveButton("Allow") { _, _ ->
                            val neededOs = mutableListOf<String>()
                            if (request.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE) &&
                                ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED
                            ) {
                                neededOs.add(Manifest.permission.CAMERA)
                            }
                            if (request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE) &&
                                ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED
                            ) {
                                neededOs.add(Manifest.permission.RECORD_AUDIO)
                            }
                            if (neededOs.isNotEmpty()) {
                                pendingWebPermission = request
                                mediaPermissionLauncher.launch(neededOs.toTypedArray())
                            } else {
                                request.grant(request.resources)
                            }
                        }
                        .setNegativeButton("Block") { _, _ -> request.deny() }
                        .setOnCancelListener { request.deny() }
                        .show()
                }
            }

            override fun onGeolocationPermissionsShowPrompt(
                origin: String?,
                callback: GeolocationPermissions.Callback?
            ) {
                if (origin == null || callback == null) return
                runOnUiThread {
                    AlertDialog.Builder(this@MainActivity)
                        .setTitle("Location Request")
                        .setMessage("$origin wants to access your location.")
                        .setPositiveButton("Allow") { _, _ ->
                            if (ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                                pendingGeoOrigin = origin
                                pendingGeoCallback = callback
                                locationPermissionLauncher.launch(Manifest.permission.ACCESS_FINE_LOCATION)
                            } else {
                                callback.invoke(origin, true, false)
                            }
                        }
                        .setNegativeButton("Block") { _, _ -> callback.invoke(origin, false, false) }
                        .setOnCancelListener { callback.invoke(origin, false, false) }
                        .show()
                }
            }

            override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
                if (view == null || callback == null) return
                customFullscreenView = view
                customViewCallback = callback
                browserRoot.visibility = View.GONE
                fullscreenContainer.addView(view)
                fullscreenContainer.visibility = View.VISIBLE
            }

            override fun onHideCustomView() {
                hideFullscreenView()
            }
        }

        tab.webView = wv
        return wv
    }

    private fun hideFullscreenView() {
        customFullscreenView?.let { fullscreenContainer.removeView(it) }
        customFullscreenView = null
        fullscreenContainer.visibility = View.GONE
        browserRoot.visibility = View.VISIBLE
        customViewCallback?.onCustomViewHidden()
        customViewCallback = null
    }

    private fun applyUserAgent(wv: WebView, desktopMode: Boolean) {
        val baseUa = WebSettings.getDefaultUserAgent(this)
            .replace("; wv", "")
            .replace(Regex("\\s*Version/\\S+"), "")
        wv.settings.userAgentString = if (desktopMode) {
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
        } else {
            baseUa
        }
    }

    private fun showTabsDialog() {
        val items = tabs.map { t ->
            val state = when {
                t.id == activeTabId -> "Active"
                t.keepAwake -> "Live"
                else -> "Sleeping"
            }
            "${t.title.take(36)}  [$state]"
        }.toTypedArray()

        AlertDialog.Builder(this)
            .setTitle("Open Tabs (${tabs.size})")
            .setItems(items) { _, which ->
                val chosen = tabs.getOrNull(which) ?: return@setItems
                showTabActionsDialog(chosen)
            }
            .setPositiveButton("New Tab") { _, _ ->
                openNewTab(getString(R.string.default_home_url))
            }
            .setNegativeButton("Close", null)
            .show()
    }

    private fun showTabActionsDialog(tab: BrowserTab) {
        val awakeLabel = if (tab.keepAwake) "Allow tab to sleep (default)" else "Keep tab awake (live)"
        val actions = arrayOf("Switch to tab", awakeLabel, "Close tab")
        AlertDialog.Builder(this)
            .setTitle(tab.title.take(40))
            .setItems(actions) { _, which ->
                when (which) {
                    0 -> switchToTab(tab.id)
                    1 -> {
                        tab.keepAwake = !tab.keepAwake
                        Toast.makeText(
                            this,
                            if (tab.keepAwake) "Tab stays live in background" else "Tab will sleep when inactive",
                            Toast.LENGTH_SHORT
                        ).show()
                    }
                    2 -> closeTab(tab.id)
                }
            }
            .show()
    }

    private fun showBookmarksDialog() {
        val list = BookmarkStore.load(this)
        val current = activeTab()
        val isSaved = current != null && list.any { it.url == current.url }
        val labels = list.map { "${it.title.take(38)}\n${it.url.take(48)}" }.toTypedArray()

        val builder = AlertDialog.Builder(this)
            .setTitle("Bookmarks (${list.size})")
            .setPositiveButton(if (isSaved) "Remove Current" else "Bookmark Page") { _, _ ->
                if (current == null) return@setPositiveButton
                if (isSaved) {
                    list.removeAll { it.url == current.url }
                    Toast.makeText(this, "Bookmark removed", Toast.LENGTH_SHORT).show()
                } else {
                    list.add(0, PeakBookmark(current.title, current.url))
                    Toast.makeText(this, "Saved to bookmarks", Toast.LENGTH_SHORT).show()
                }
                BookmarkStore.save(this, list)
            }
            .setNegativeButton("Close", null)

        if (list.isEmpty()) {
            builder.setMessage("No bookmarks yet. Tap \"Bookmark Page\" to save the current site.")
        } else {
            builder.setItems(labels) { _, which ->
                list.getOrNull(which)?.let { bm -> openNewTab(bm.url) }
            }
        }
        builder.show()
    }

    private fun showOverflowMenu() {
        val tab = activeTab() ?: return
        val popup = PopupMenu(this, btnMenu)
        popup.menu.add(0, 1, 0, "Reload page")
        popup.menu.add(0, 2, 1, if (tab.desktopMode) "Use Mobile site" else "Request Desktop site")
        popup.menu.add(0, 3, 2, "Share link")
        popup.menu.add(0, 4, 3, "Clear Cache Only (keeps logins)")
        popup.menu.add(0, 5, 4, "Clear Cookies & Site Data")
        popup.menu.add(0, 6, 5, "About Peak for Android")

        popup.setOnMenuItemClickListener { item ->
            when (item.itemId) {
                1 -> tab.webView?.reload()
                2 -> {
                    tab.desktopMode = !tab.desktopMode
                    tab.webView?.let { wv ->
                        applyUserAgent(wv, tab.desktopMode)
                        wv.reload()
                    }
                    Toast.makeText(
                        this,
                        if (tab.desktopMode) "Desktop site enabled" else "Mobile site enabled",
                        Toast.LENGTH_SHORT
                    ).show()
                }
                3 -> {
                    val shareIntent = Intent(Intent.ACTION_SEND).apply {
                        type = "text/plain"
                        putExtra(Intent.EXTRA_TEXT, tab.url)
                    }
                    startActivity(Intent.createChooser(shareIntent, "Share link"))
                }
                4 -> {
                    tab.webView?.clearCache(true)
                    Toast.makeText(this, "Cache cleared — logins kept!", Toast.LENGTH_SHORT).show()
                }
                5 -> {
                    AlertDialog.Builder(this)
                        .setTitle("Clear all cookies & logins?")
                        .setMessage("This will sign you out of websites in Peak for Android.")
                        .setPositiveButton("Clear All") { _, _ ->
                            CookieManager.getInstance().removeAllCookies(null)
                            CookieManager.getInstance().flush()
                            tab.webView?.clearCache(true)
                            tab.webView?.clearHistory()
                            Toast.makeText(this, "Cookies & cache cleared", Toast.LENGTH_SHORT).show()
                        }
                        .setNegativeButton("Cancel", null)
                        .show()
                }
                6 -> {
                    AlertDialog.Builder(this)
                        .setTitle("Peak Browser for Android v1.0.0")
                        .setMessage("Built by FloresOps.\n\n• Real Shield ad & tracker blocking\n• Smart sleeping tabs to save RAM\n• Camera, mic & location prompts\n• Cache-only cleaner (keeps logins)\n\nZero telemetry.")
                        .setPositiveButton("OK", null)
                        .show()
                }
            }
            true
        }
        popup.show()
    }

    private fun updateShieldUi() {
        btnShield.text = if (shieldEnabled) "🛡 $blockedCount" else "🛡 Off"
        btnShield.setTextColor(
            ContextCompat.getColor(
                this,
                if (shieldEnabled) R.color.peak_shield_on else R.color.peak_muted
            )
        )
    }

    private fun updateTabBadge() {
        tabCountBadge.text = if (tabs.size > 99) "99+" else tabs.size.toString()
    }

    private fun updateNavButtons() {
        val wv = activeTab()?.webView
        btnBack.isEnabled = wv?.canGoBack() == true
        btnBack.alpha = if (btnBack.isEnabled) 1f else 0.35f
        btnForward.isEnabled = wv?.canGoForward() == true
        btnForward.alpha = if (btnForward.isEnabled) 1f else 0.35f
    }

    private fun hideKeyboard() {
        val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager
        imm.hideSoftInputFromWindow(addressInput.windowToken, 0)
        addressInput.clearFocus()
    }

    override fun onPause() {
        super.onPause()
        activeTab()?.webView?.onPause()
    }

    override fun onResume() {
        super.onResume()
        activeTab()?.webView?.onResume()
    }

    override fun onDestroy() {
        for (t in tabs) {
            t.webView?.destroy()
            t.webView = null
        }
        super.onDestroy()
    }
}
