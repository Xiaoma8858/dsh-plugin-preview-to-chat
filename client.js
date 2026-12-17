window.__ModuleLoader__.load({
  id: '@local/dsh-preview-to-chat',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'previewToChat'
    const FILE_ADDRESS_PREFIX = 'dsh-resource://file/'
    const SELECTION_KIND = 'preview-selection'
    const ICON_KEY = 'preview-to-chat.add'

    const zh = {
      'selection.addToChat': '添加到对话',
      'selection.addToChatFailed': '无法添加选中的文本，请返回对话后重试',
      'selection.copy': '复制',
      'selection.copyFailed': '复制失败',
      'file.addToChat': '添加到对话',
      'file.addToChatFailed': '无法添加文件，请返回对话后重试',
    }
    const en = {
      'selection.addToChat': 'Add to chat',
      'selection.addToChatFailed': 'Couldn’t add the selected text. Return to the chat and try again.',
      'selection.copy': 'Copy',
      'selection.copyFailed': 'Copy failed',
      'file.addToChat': 'Add to chat',
      'file.addToChatFailed': 'Couldn’t add the file. Return to the chat and try again.',
    }

    /**
     * Read a `dsh-resource://file/...` address into its scope and path.
     * Mirrors the public grammar used by file tabs, with no module dependency.
     * @param {string} address - resource address.
     * @returns {{ scope: 'session', sessionId: string, path: string } | { scope: 'absolute', path: string } | undefined} parsed address.
     */
    function parseFileAddress(address) {
      try {
        if (typeof address !== 'string' || !address.startsWith(FILE_ADDRESS_PREFIX)) return undefined
        const end = address.search(/[?#]/)
        const raw = address.slice(FILE_ADDRESS_PREFIX.length, end === -1 ? undefined : end)
        const parts = raw.split('/')
        const scope = parts.shift()
        if (scope === 'session') {
          const id = parts.shift()
          if (id === undefined || id === '' || parts.length === 0) return undefined
          return { scope, sessionId: decodeURIComponent(id), path: parts.map(decodeURIComponent).join('/') }
        }
        if (scope === 'absolute') {
          const unc = parts[0] === '' && parts.length > 1
          const segments = (unc ? parts.slice(1) : parts).map(decodeURIComponent)
          if (segments.length === 0 || segments[0] === '') return undefined
          const path = unc
            ? `//${segments.join('/')}`
            : /^[A-Za-z]:$/.test(segments[0]) ? segments.join('/') : `/${segments.join('/')}`
          return { scope, path }
        }
        return undefined
      } catch {
        return undefined
      }
    }

    function isWindowsStylePath(value) {
      return /^[A-Za-z]:[/\\]/.test(value) || value.startsWith('\\\\')
    }

    function isAbsoluteWorkspacePath(path) {
      return path.startsWith('/') || isWindowsStylePath(path)
    }

    /**
     * Resolve a workspace-relative path using the same spelling rule as DSH's file helpers.
     * @param {string | undefined} cwd - session workspace root.
     * @param {string} path - absolute or workspace-relative path.
     * @returns {string} absolute path when a root exists, otherwise the original path.
     */
    function resolveWorkspacePath(cwd, path) {
      if (isAbsoluteWorkspacePath(path)) return path
      if (cwd === undefined || cwd === '') return path
      const separator = isWindowsStylePath(cwd) && cwd.includes('\\') ? '\\' : '/'
      const base = cwd.replace(/[/\\]+$/, '')
      const relative = path.replace(/^(?:\.?[/\\])+/, '')
      return `${base}${separator}${relative}`
    }

    function workspaceTitleOf(path) {
      const trimmed = String(path).replace(/[/\\]+$/, '')
      const separator = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'))
      return trimmed.slice(separator + 1)
    }

    /**
     * Format an absolute/workspace path as the composer's `@file` mention.
     * @param {string} path - resolved file path.
     * @returns {string | undefined} mention text, or undefined for grammar-breaking control characters/quotes.
     */
    function formatFileMention(path) {
      if (/[\u0000-\u001f\u007f-\u009f"]/u.test(path)) return undefined
      if (/\s/u.test(path)) return `@"${path}"`
      return `@${path}`
    }

    /**
     * Read the Session's working directory from its live projection or the session list.
     * @param {object} sessions - ctx.sessions service.
     * @param {string} sessionId - target Session.
     * @returns {string | undefined} working directory.
     */
    function sessionDirectory(sessions, sessionId) {
      try {
        const live = sessions.binding(sessionId)?.session?.projections?.faceOf?.('workingDirectory')?.getSnapshot?.()
        if (typeof live === 'string') return live
      } catch { /* fall back to the list snapshot */ }
      try {
        const list = sessions.list?.getSnapshot?.()
        const projected = list?.projectionsBySession?.[sessionId]?.values?.workingDirectory
        if (typeof projected === 'string') return projected
        const row = list?.byId?.[sessionId]
        if (typeof row?.projectionValues?.workingDirectory === 'string') return row.projectionValues.workingDirectory
        if (typeof row?.cwd === 'string') return row.cwd
      } catch { /* no directory known */ }
      return undefined
    }

    function fallbackCopy(text) {
      if (typeof document === 'undefined') return false
      const textarea = document.createElement('textarea')
      textarea.value = text
      textarea.setAttribute('readonly', '')
      textarea.style.position = 'fixed'
      textarea.style.top = '0'
      textarea.style.left = '0'
      textarea.style.opacity = '0'
      document.body?.appendChild(textarea)
      try { textarea.select() } catch { /* selection is best effort */ }
      let copied = false
      try { copied = document.execCommand('copy') } catch { copied = false }
      try { textarea.remove() } catch { /* detached sandboxes are harmless */ }
      return copied
    }

    function copyText(text) {
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard !== undefined
          && typeof navigator.clipboard.writeText === 'function') {
          return navigator.clipboard.writeText(text).then(() => true, () => fallbackCopy(text))
        }
      } catch { /* use the selection fallback */ }
      return Promise.resolve(fallbackCopy(text))
    }

    /** Small chat-bubble-plus glyph rendered by the contextMenu.icon Slot for Add to chat rows. */
    function AddToChatIcon() {
      return h('svg', {
        viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.25, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      },
      h('path', { d: 'M2.25 2.75h11.5A1.25 1.25 0 0 1 15 4v6.25a1.25 1.25 0 0 1-1.25 1.25H10.75L7.25 14v-2.5H2.25A1.25 1.25 0 0 1 1 10.25V4a1.25 1.25 0 0 1 1.25-1.25Z' }),
      h('path', { d: 'M8 4.9v4.2M5.9 7h4.2' }))
    }

    /**
     * Register the context-menu providers and capture listener.
     * @param {object} ctx - client root context with contextMenus, sessions, conversation, sidebarRight, locale.
     */
    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh, en, ja: en, es: en, fr: en, de: en, ru: en, pt: en }), 'preview-to-chat: dictionaries')
      const t = ctx.locale.bind(NS)

      const resolveInput = (sessionId) => {
        if (typeof sessionId !== 'string' || sessionId === '') return undefined
        const binding = ctx.sessions.binding(sessionId)
        if (binding === undefined) return undefined
        const input = ctx.conversation.input.for(binding.ctx)
        const editable = () => ctx.sessions.binding(sessionId) === binding && input.canInsertReferences()
        return { input, editable }
      }

      const currentPreviewSessionId = () => {
        try {
          const mounted = ctx.sidebarRight.mounted.getSnapshot()
          if (typeof mounted === 'string' && mounted !== '') return mounted
          const active = ctx.sidebarRight.active()
          const file = active === undefined ? undefined : parseFileAddress(active.contentId)
          if (file?.scope === 'session') return file.sessionId
        } catch { /* no sidebar session */ }
        return undefined
      }

      // Selected text in any right-sidebar preview: DSH-styled menu with Add to chat + Copy.
      ctx.effect(() => ctx.contextMenus.register({
        id: 'preview-to-chat.selection',
        target: SELECTION_KIND,
        order: 10,
        observe: () => [ctx.locale],
        resolve: (value) => {
          const text = typeof value?.text === 'string' ? value.text : ''
          if (text.trim() === '') return []
          const current = resolveInput(value.sessionId)
          const editable = () => current !== undefined && current.editable()
            && current.input.state?.getSnapshot?.().phase === 'plain'
          return [
            {
              id: 'addToChat',
              label: t('selection.addToChat'),
              icon: { key: ICON_KEY },
              disabled: !editable(),
              failureLabel: t('selection.addToChatFailed'),
              run: () => {
                if (current === undefined || !editable() || !current.input.insertQuote(text)) {
                  throw new Error('Quote insertion unavailable')
                }
                try { window.getSelection()?.removeAllRanges?.() } catch { /* selection is optional */ }
                current.input.focus()
              },
            },
            {
              id: 'copy',
              label: t('selection.copy'),
              separatorBefore: true,
              failureLabel: t('selection.copyFailed'),
              run: async () => {
                const copied = await copyText(text)
                if (!copied) throw new Error('Copy failed')
              },
            },
          ]
        },
      }), 'preview-to-chat: selection menu actions')

      // Right-sidebar file tab: add the file as an @ reference to that tab's Session draft.
      ctx.effect(() => ctx.contextMenus.register({
        id: 'preview-to-chat.file-tab',
        target: 'tab',
        order: 50,
        observe: () => [ctx.locale],
        resolve: (target) => {
          const tab = target?.tab
          if (tab === undefined || tab === null) return []
          const file = parseFileAddress(tab.contentId)
          if (file === undefined) return []
          const absolutePath = resolveWorkspacePath(sessionDirectory(ctx.sessions, target.sessionId), file.path)
          const mention = formatFileMention(absolutePath)
          const current = resolveInput(target.sessionId)
          const editable = () => current !== undefined && current.editable()
          return [
            {
              id: 'addToChat',
              label: t('file.addToChat'),
              icon: { key: ICON_KEY },
              disabled: mention === undefined || current === undefined || !editable(),
              failureLabel: t('file.addToChatFailed'),
              run: () => {
                if (mention === undefined || current === undefined || !editable()
                  || !current.input.addReferences([{
                    source: 'reference',
                    ref: mention,
                    label: workspaceTitleOf(absolutePath),
                    appearance: 'file',
                    clipboardText: mention,
                  }])) throw new Error('File reference insertion unavailable')
                current.input.focus()
              },
            },
          ]
        },
      }), 'preview-to-chat: file tab menu action')

      ctx.effect(() => ctx.slots.inject('contextMenu.icon', () => ctx.slots.register({
        name: 'contextMenu.icon',
        key: ICON_KEY,
      }, AddToChatIcon)), 'preview-to-chat: menu icon')

      // Browser native selection menus cannot be extended from a renderer. Replace only the
      // preview-body selection gesture with DSH's own context menu, preserving a Copy action.
      ctx.effect(() => {
        if (typeof document === 'undefined' || typeof window === 'undefined') return () => {}
        const elementOf = (node) => {
          if (node === null || node === undefined) return null
          return node.nodeType === 1 ? node : node.parentElement ?? null
        }
        const previewBodyOf = (node) => {
          const element = elementOf(node)
          return typeof element?.closest === 'function' ? element.closest('[data-textpreview-body]') : null
        }
        const onContextMenu = (event) => {
          if (event.defaultPrevented) return
          const targetBody = previewBodyOf(event.target)
          if (targetBody === null) return
          const selection = window.getSelection?.()
          if (selection === null || selection === undefined || selection.isCollapsed || selection.rangeCount === 0) return
          const text = selection.toString().replace(/\r\n?/g, '\n')
          if (text.trim() === '') return
          const range = selection.getRangeAt(0)
          const selectionBody = previewBodyOf(range.commonAncestorContainer)
          if (selectionBody === null || selectionBody !== targetBody) return
          event.preventDefault()
          event.stopPropagation()
          ctx.contextMenus.open({
            kind: SELECTION_KIND,
            value: { text, sessionId: currentPreviewSessionId() ?? null },
          }, { x: event.clientX, y: event.clientY })
        }
        document.addEventListener('contextmenu', onContextMenu, true)
        return () => { document.removeEventListener('contextmenu', onContextMenu, true) }
      }, 'preview-to-chat: preview selection listener')
    }

    if (globalThis.__DSH_PREVIEW_TO_CHAT_TEST__ === true) {
      globalThis.__DSH_PREVIEW_TO_CHAT_TEST_API__ = {
        NS, SELECTION_KIND, parseFileAddress, resolveWorkspacePath, workspaceTitleOf,
        formatFileMention, sessionDirectory, copyText, AddToChatIcon, apply, zh, en,
      }
    }

    return {
      inject: ['contextMenus', 'locale', 'sessions', 'conversation', 'sidebarRight', 'slots'],
      apply,
    }
  },
})
