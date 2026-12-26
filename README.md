# PixelForge Lab — Digital Image Processing Studio

A full-stack Digital Image Processing (DIP) workstation built with **Python (Flask)** and **HTML5 / CSS3 / Vanilla JavaScript**. Every image processing algorithm in `filters.py` is implemented from scratch using pure Python loops, `collections.deque`, and NumPy (including `np.fft`), strictly grounded in the course section implementations without `cv2`, `scipy.ndimage`, or `scikit-learn` shortcuts.

## Project Structure

```text
├── app.py                  # Flask server and /process JSON API
├── filters.py              # All 20 DIP algorithms implemented from scratch
├── run.bat                 # Windows one-click launcher using `py`
├── README.md               # Setup and usage documentation
├── templates/
│   └── index.html          # 3-Column Bento Workstation UI shell
└── static/
    ├── style.css           # Midnight Cobalt, Copper Amber & Cool Slate theme
    ├── app.js              # Interactive studio logic, histograms, loupe, diagnostics & export
    └── samples/            # 4 offline-ready photographic sample images (~560px wide)
        ├── architecture.jpg
        ├── mountain.jpg
        ├── night_street.jpg
        └── leaf_macro.jpg
```

## Dependencies

- Python 3.9+
- `flask`
- `numpy`
- `pillow`

## Setup & Run

### Option 1: One-Click Windows Launcher
Double-click `run.bat` (or run `run.bat` in a terminal). It checks for `flask`, `numpy`, and `pillow`, installs any missing package automatically via `py -m pip install`, opens `http://127.0.0.1:5000` in your default browser, and starts the Flask server.

### Option 2: Manual Terminal Run
```bash
py -m pip install flask numpy pillow
py app.py
```
Then open `http://127.0.0.1:5000` in your browser.

## Implemented Algorithms (`filters.py`)

- **Point & Tone Operations:** `to_grayscale`, `thresholding`, `brightness_adjustment`, `contrast_stretching`, `histogram_equalization`, `gamma_correction`
- **Spatial Filtering & Noise:** `median_filter`, `average_filter`, `add_salt_and_pepper_noise`
- **Edge Detection & Sharpening:** `sobel_edge_detection`, `laplacian_edge_detection`, `butterworth_high_pass_sharpen`
- **Frequency Domain (2D FFT):** `ideal_low_pass`, `ideal_high_pass`, `gaussian_low_pass`, `gaussian_high_pass`, `butterworth_low_pass`
- **Segmentation:** `edge_segmentation_hole_filling` (Sobel + border BFS via `collections.deque`), `knn_color_segmentation` (pure NumPy Euclidean KNN)
