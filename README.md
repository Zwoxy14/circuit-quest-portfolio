# Circuit Quest photo guide

The About page has photo frames embedded in the game world. The frames are placeholders until you add your own photos; no generated or stock photos are included.

## Add a photo

1. Copy your photograph into the matching folder below.
2. Rename it to the filename shown (or update the corresponding `src` in `about.html`).
3. Keep the actual file extension (`.jpg`, `.jpeg`, `.png`, or `.webp`) and make sure it matches the `src`.
4. Refresh the About page. The frame will use the photograph when it loads; otherwise it stays a clearly marked placeholder.
5. To change the text shown in the enlarged lightbox, edit that frame's `.photo-caption` in `about.html`. Keep the image's `alt` text descriptive.

On Windows, turn on **File name extensions** in File Explorer before renaming photos. Otherwise, the known extension may be hidden, and adding `.jpg` can accidentally create names such as `photo.jpg.jpeg`. Use one extension that matches the real image format.

| Folder | Suggested filename | Used for |
| --- | --- | --- |
| `images/profile/` | `amin-profile.jpeg` | Player profile frame in the starting area |
| `images/watchmen/` | `ada-watchmen-team.jpeg` | ADA Watchmen headquarters display |
| `images/cinemates/` | `cinemates-event.jpeg` | CineMates cinema/event display |
| `images/university/` | `ada-campus.jpg` | ADA University campus information board |
| `images/university/` | `ada-university.png` | ADA University campus display |
| `images/robotics/` | `robotics-breadboard.jpg` | Robotics / electronics lab monitor |
| `images/projects/` | `digital-logic-gates.jpeg` | Digital Logic Gates project photo on the Projects page and in the game |
| `images/projects/` | `WhatsApp Image 2026-12-06 at 10.30.47.jpeg` | Hour of Code project cover |

Images in the game are shown in small digital frames using `object-fit: cover`; the lightbox preserves the full image with `object-fit: contain`. Use the source images directly—no resizing is required. Each frame has descriptive alternative text in `about.html`, which you can adjust to match your photo.

## Projects image

The Digital Logic Gates card optionally loads `images/projects/digital-logic-gates.jpeg`, the Hour of Code card loads `images/projects/WhatsApp Image 2026-12-06 at 10.30.47.jpeg`, and the Robotics card optionally loads `images/robotics/robotics-breadboard.jpg`. If an image is absent, a labeled placeholder is shown. Hour of Code currently retains its requested “details and materials will be added soon” copy.

All paths are relative to the project root, so the website remains compatible with GitHub Pages.

## Background music

The navigation music controls play an original chiptune synthesized in the browser with the Web Audio API; no external or copyrighted music file is used. Music is off by default. Play/pause and mute preferences are saved in local storage. Since each page is a separate static document, navigation briefly interrupts playback; when music was playing, it resumes near the same point in the loop on the next page.
