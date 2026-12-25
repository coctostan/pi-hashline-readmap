# Changelog

What changed in each release of tablekit, newest first.

## Unreleased

### Added

### Changed

### Fixed

- `join` keeps the column order of the first file. (#415)

## 2.4.0 (2026-03-02)

### Added

- `tablekit join` joins two files on a shared column. (#402)
- `--delimiter` accepts `tab` as a name. (#409)

### Changed

- `sort` reads numbers as numbers unless `--text` is given. (#411)

### Fixed

- `head` no longer prints a blank line for an empty file. (#404)
- A quoted field may hold a line break. (#407)
- `stats` prints dates as dates. (#413)

## 2.3.1 (2026-01-19)

### Fixed

- `export` writes UTF-8 on every platform. (#396)
- `--columns` keeps the order the columns are given in. (#398)

## 2.3.0 (2025-12-08)

### Added

- `tablekit export --json` writes one object per row. (#381)
- `tablekit stats` prints the median. (#385)

### Changed

- `stats` skips empty cells instead of counting them as zero. (#386)

### Fixed

- `filter` compares dates by day. (#379)
- `sort` is stable. (#383)

## 2.2.0 (2025-10-27)

### Added

- `tablekit filter` takes more than one condition. (#360)

### Changed

- `--delimiter` must be one character. (#364)

### Fixed

- A file with no header row is reported as such. (#358)
- `export` no longer drops the last row of a file without a final line break. (#366)

## 2.1.0 (2025-09-02)

### Added

- `tablekit stats` prints the mean, the minimum and the maximum of a column. (#341)

### Fixed

- `head -n 0` prints the header row alone. (#339)
