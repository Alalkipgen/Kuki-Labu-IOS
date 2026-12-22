# Entry models

The TypeScript hymn models follow Android's pinned `domain/model/Models.kt`. User-row shapes follow
Android `data/db/UserDb.kt`; favourites, history, setlist items, collection items and chords all
carry `bookId` and `number`. The backup interfaces follow the fields in `domain/Backup.kt`, where
the external file names the book field `book` rather than `bookId` (W-4).

These are types only: no database, persistence, settings defaults, backup parser or encoder is
implemented by this change. A JavaScript `number` does not represent every Kotlin `Long` exactly;
the backup implementation must handle integer precision explicitly and pass Android-generated
vectors and round-trip tests before claiming compatibility. The shared backup vectors are not yet
available at the current pin.
