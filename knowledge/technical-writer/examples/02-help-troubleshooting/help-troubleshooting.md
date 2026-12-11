# Help: if Old Photo Restorer seems stuck

Old Photo Restorer works entirely on your device. Your photos are never uploaded. These steps fix almost every "stuck" problem. Try them in order and stop when the app works again.

## Restoring never finishes

1. Press **Cancel**. Your original photo is not changed.
2. Try again with a smaller photo, or choose **Enlarge: 2×** instead of **4×**. Very large photos can use more memory than a phone or tablet has.
3. Reload the page. Your library is kept.

## "Updating…" or "Close other tabs" does not go away

The app was updated while it was open in another tab or window. The old tab is holding on to your library.

1. Close every other tab or window that shows Old Photo Restorer.
2. Reload this tab.

## The restoration engine couldn't start

The engine is a large download (about 11 MB) the first time.

1. Check that you're online, then press **Try again**.
2. If it still fails, reload the page.

## The camera doesn't work

- If you see "Camera access is off for this site", turn camera access back on in your browser's site settings, or press **Upload photo** instead.
- If another app is using the camera (a video call, for example), close that app and press **Try again**.
- The camera only works on the secure (https) address of the app.

## Start over in Chrome (removes your library)

> [!CAUTION]
> These steps delete every scan in your library on this device. Use **Export library** first if you want to keep them.

1. Open the app's page in Chrome and press **F12** (or **Cmd+Option+I** on a Mac) to open Chrome DevTools.
2. Choose the **Application** panel.
3. To remove only the library: in the sidebar, expand **IndexedDB**, select **photo-restorer**, then choose **Delete database**.
4. To reset everything for this site: open the **Storage** pane, make sure **IndexedDB** is selected, then choose **Clear site data**.
5. Reload the page.

## Where your photos are kept

Your library is stored by your browser on this device, for this website address only. It stays after a reload or a restart. Your browser may remove it if the device runs very low on space. Safari may also remove it if you don't use the app for seven days. **Export library** keeps a copy you control.
