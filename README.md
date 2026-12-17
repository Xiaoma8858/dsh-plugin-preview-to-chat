# Preview to chat

Adds two right-click actions for getting file content into the conversation draft without sending it:

1. **Selected text in a file preview** — right-clicking a non-empty selection inside any right-sidebar document preview opens a compact DSH menu with:
   - **添加到对话 / Add to chat**: inserts the selected text into the active/on-screen conversation composer as an atomic Markdown quote (`SessionInput.insertQuote`). The composer drafts a blockquote; nothing is sent.
   - **复制 / Copy**: copies the same selected text.
2. **File tab context menu** — right-clicking a right-sidebar file tab (QML, JSON, C++, logs, images, PDFs, …) adds **添加到对话 / Add to chat** above the existing close actions. It inserts an `@` file reference into that tab's Session draft using `SessionInput.addReferences`, matching the built-in file-tree action from `dsh-client-ui-reference`. Nothing is sent.

Both actions are disabled when the target conversation draft cannot accept input, and report a localized failure if editability changes while the menu is open.

## Extension points

- Registers a `contextMenus` provider for the built-in `tab` target (`preview-to-chat.file-tab`, order 50) to read `tab.contentId` and add the file reference.
- Registers a custom `preview-selection` target (`preview-to-chat.selection`) and a capture-phase `contextmenu` listener on `[data-textpreview-body]`. The listener only replaces the native menu when the right-click target and the current selection are both inside a document preview body and the selection is non-blank.
- Uses `ctx.sidebarRight.mounted` to find the active/on-screen Session for a preview selection.
- No Host config, file writes, or external resources; all listeners and menu providers are removed when the plugin is disabled.
