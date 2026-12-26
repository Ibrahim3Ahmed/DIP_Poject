"""
PixelForge Lab — Digital Image Processing Algorithms
Strictly grounded in the course section reference implementations using pure Python loops,
collections.deque, and NumPy (no cv2, scipy.ndimage, or scikit-learn filter shortcuts).
"""

from collections import deque
import numpy as np


def ensure_gray(img):
    """Auto-convert RGB/RGBA images to 2D uint8 grayscale using 0.299R + 0.587G + 0.114B."""
    arr = np.asarray(img)
    if arr.ndim == 2:
        return arr.astype(np.uint8)
    rgb = arr[:, :, :3].astype(np.float64)
    gray = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]
    return np.clip(gray, 0, 255).astype(np.uint8)


def to_grayscale(img):
    """Pixel-by-pixel loop conversion matching section formula int(0.299*R + 0.587*G + 0.114*B)."""
    arr = np.asarray(img)
    if arr.ndim == 2:
        return arr.astype(np.uint8)

    height, width, _ = arr.shape
    gray = np.zeros((height, width), dtype=np.uint8)

    for i in range(height):
        for j in range(width):
            R = int(arr[i, j, 0])
            G = int(arr[i, j, 1])
            B = int(arr[i, j, 2])
            gray_value = int(0.299 * R + 0.587 * G + 0.114 * B)
            gray[i, j] = gray_value

    return gray


def thresholding(img, T=128):
    """Auto-grayscale + pixel loop binary thresholding (255 if gray[i, j] >= T else 0)."""
    gray = ensure_gray(img)
    height, width = gray.shape
    threshold = int(T)
    binary = np.zeros((height, width), dtype=np.uint8)

    for i in range(height):
        for j in range(width):
            if gray[i, j] >= threshold:
                binary[i, j] = 255
            else:
                binary[i, j] = 0

    return binary


def brightness_adjustment(img, bias=40):
    """Add integer bias in int32 and clip to [0, 255] matching section brightness adjustment."""
    arr = np.asarray(img)
    bright_arr = arr.astype(np.int32) + int(bias)
    bright_arr = np.clip(bright_arr, 0, 255).astype(np.uint8)
    return bright_arr


def contrast_stretching(img):
    """Per-channel min-max contrast stretching: (channel - r_min) * 255.0 / (r_max - r_min)."""
    arr = np.asarray(img)
    if arr.ndim == 2:
        channel = arr.astype(np.float32)
        r_min = np.min(channel)
        r_max = np.max(channel)
        if r_max > r_min:
            return np.clip((channel - r_min) * 255.0 / (r_max - r_min), 0, 255).astype(np.uint8)
        return channel.astype(np.uint8)

    stretched = np.zeros_like(arr, dtype=np.uint8)
    channels = min(arr.shape[2], 3)
    for c in range(channels):
        channel = arr[:, :, c].astype(np.float32)
        r_min = np.min(channel)
        r_max = np.max(channel)
        if r_max > r_min:
            stretched[:, :, c] = np.clip((channel - r_min) * 255.0 / (r_max - r_min), 0, 255).astype(np.uint8)
        else:
            stretched[:, :, c] = channel.astype(np.uint8)

    return stretched


def histogram_equalization(img):
    """Auto-grayscale + np.bincount, cumulative sum CDF, cdf_min, and LUT mapping."""
    gray = ensure_gray(img)
    hist = np.bincount(gray.ravel(), minlength=256)
    cdf = hist.cumsum()
    nonzero = cdf[cdf > 0]
    if nonzero.size == 0:
        return gray

    cdf_min = nonzero.min()
    total_pixels = gray.size

    if total_pixels > cdf_min:
        lut = np.round((cdf - cdf_min) * 255.0 / (total_pixels - cdf_min))
        lut = np.clip(lut, 0, 255).astype(np.uint8)
    else:
        lut = np.arange(256, dtype=np.uint8)

    equalized = lut[gray]
    return equalized


def gamma_correction(img, gamma=1.5):
    """Normalize to [0, 1], apply np.power(normalized, gamma), scale by 255, clip to uint8."""
    arr = np.asarray(img)
    normalized = arr.astype(np.float32) / 255.0
    corrected = np.power(normalized, float(gamma))
    corrected = np.clip(corrected * 255.0, 0, 255).astype(np.uint8)
    return corrected


def median_filter(img, ksize=3):
    """Odd ksize >= 3 sliding window per channel, sorting neighborhood and picking median."""
    arr = np.asarray(img)
    k = int(ksize)
    if k < 3:
        k = 3
    if k % 2 == 0:
        k += 1
    pad = k // 2

    if arr.ndim == 2:
        m, n = arr.shape
        img_new = arr.copy().astype(np.uint8)
        for i in range(pad, m - pad):
            for j in range(pad, n - pad):
                temp = []
                for di in range(-pad, pad + 1):
                    for dj in range(-pad, pad + 1):
                        temp.append(int(arr[i + di, j + dj]))
                temp = sorted(temp)
                img_new[i, j] = temp[len(temp) // 2]
        return img_new

    m, n, c = arr.shape
    c = min(c, 3)
    img_new = arr[:, :, :c].copy().astype(np.uint8)
    for ch in range(c):
        for i in range(pad, m - pad):
            for j in range(pad, n - pad):
                temp = []
                for di in range(-pad, pad + 1):
                    for dj in range(-pad, pad + 1):
                        temp.append(int(arr[i + di, j + dj, ch]))
                temp = sorted(temp)
                img_new[i, j, ch] = temp[len(temp) // 2]

    return img_new


def average_filter(img, ksize=3):
    """Odd ksize >= 3 uniform averaging mask np.ones([ksize, ksize]) / (ksize * ksize) per channel."""
    arr = np.asarray(img)
    k = int(ksize)
    if k < 3:
        k = 3
    if k % 2 == 0:
        k += 1
    pad = k // 2

    mask = np.ones([k, k], dtype=float) / (k * k)

    if arr.ndim == 2:
        m, n = arr.shape
        img_new = arr.copy().astype(np.uint8)
        img_float = arr.astype(float)
        for i in range(pad, m - pad):
            for j in range(pad, n - pad):
                region = img_float[i - pad : i + pad + 1, j - pad : j + pad + 1]
                val = float((region * mask).sum())
                img_new[i, j] = int(np.clip(val, 0, 255))
        return img_new

    m, n, c = arr.shape
    c = min(c, 3)
    img_new = arr[:, :, :c].copy().astype(np.uint8)
    img_float = arr[:, :, :c].astype(float)
    mask_3d = mask[:, :, None]
    for i in range(pad, m - pad):
        for j in range(pad, n - pad):
            region = img_float[i - pad : i + pad + 1, j - pad : j + pad + 1]
            vals = (region * mask_3d).sum(axis=(0, 1))
            img_new[i, j] = np.clip(vals, 0, 255).astype(np.uint8)

    return img_new


def sobel_edge_detection(img):
    """Auto-grayscale + 3x3 Gx and Gy convolution, magnitude sqrt(Gx^2 + Gy^2) normalized to 0-255."""
    gray = ensure_gray(img).astype(float)

    Gx = np.array([
        [-1, 0, 1],
        [-2, 0, 2],
        [-1, 0, 1],
    ], dtype=float)

    Gy = np.array([
        [-1, -2, -1],
        [0, 0, 0],
        [1, 2, 1],
    ], dtype=float)

    rows, cols = gray.shape
    gradient_x = np.zeros((rows, cols), dtype=float)
    gradient_y = np.zeros((rows, cols), dtype=float)

    for i in range(1, rows - 1):
        for j in range(1, cols - 1):
            region = gray[i - 1 : i + 2, j - 1 : j + 2]
            gradient_x[i, j] = np.sum(region * Gx)
            gradient_y[i, j] = np.sum(region * Gy)

    magnitude = np.sqrt(gradient_x ** 2 + gradient_y ** 2)
    max_val = magnitude.max()
    if max_val > 0:
        magnitude = magnitude / max_val * 255.0

    return np.clip(magnitude, 0, 255).astype(np.uint8)


def laplacian_edge_detection(img):
    """Auto-grayscale + 3x3 Laplacian 4-neighborhood kernel, np.abs(laplacian) normalized to 0-255."""
    gray = ensure_gray(img).astype(float)

    kernel = np.array([
        [0, -1, 0],
        [-1, 4, -1],
        [0, -1, 0],
    ], dtype=float)

    rows, cols = gray.shape
    laplacian = np.zeros((rows, cols), dtype=float)

    for i in range(1, rows - 1):
        for j in range(1, cols - 1):
            region = gray[i - 1 : i + 2, j - 1 : j + 2]
            laplacian[i, j] = np.sum(region * kernel)

    laplacian = np.abs(laplacian)
    max_val = laplacian.max()
    if max_val > 0:
        laplacian = laplacian / max_val * 255.0

    return np.clip(laplacian, 0, 255).astype(np.uint8)


def ideal_low_pass(img, D0=30):
    """Auto-grayscale + 2D FFT, binary circular mask D <= D0 (1 inside, 0 outside), inverse FFT."""
    gray = ensure_gray(img)
    f = np.fft.fft2(gray)
    fshift = np.fft.fftshift(f)

    rows, cols = gray.shape
    crow, ccol = rows // 2, cols // 2
    R = max(1.0, float(D0))

    mask_Low = np.zeros((rows, cols), dtype=np.float32)
    for u in range(rows):
        for v in range(cols):
            if np.sqrt((u - crow) ** 2 + (v - ccol) ** 2) <= R:
                mask_Low[u, v] = 1.0

    filterlow = fshift * mask_Low
    img_Low = np.abs(np.fft.ifft2(np.fft.ifftshift(filterlow)))
    return np.clip(img_Low, 0, 255).astype(np.uint8)


def ideal_high_pass(img, D0=30):
    """Auto-grayscale + 2D FFT, binary circular mask D <= D0 (0 inside, 1 outside), inverse FFT."""
    gray = ensure_gray(img)
    f = np.fft.fft2(gray)
    fshift = np.fft.fftshift(f)

    rows, cols = gray.shape
    crow, ccol = rows // 2, cols // 2
    R = max(1.0, float(D0))

    mask_High = np.ones((rows, cols), dtype=np.float32)
    for u in range(rows):
        for v in range(cols):
            if np.sqrt((u - crow) ** 2 + (v - ccol) ** 2) <= R:
                mask_High[u, v] = 0.0

    filterhigh = fshift * mask_High
    img_High = np.abs(np.fft.ifft2(np.fft.ifftshift(filterhigh)))
    return np.clip(img_High, 0, 255).astype(np.uint8)


def gaussian_low_pass(img, D0=30):
    """Auto-grayscale + 2D FFT, mask exp(-(D^2) / (2 * D0^2)), inverse FFT magnitude."""
    gray = ensure_gray(img)
    f = np.fft.fft2(gray)
    fshift = np.fft.fftshift(f)

    rows, cols = gray.shape
    crow, ccol = rows // 2, cols // 2
    R = max(1.0, float(D0))

    mask_G_low = np.zeros((rows, cols), dtype=np.float32)
    for u in range(rows):
        for v in range(cols):
            D = np.sqrt((u - crow) ** 2 + (v - ccol) ** 2)
            mask_G_low[u, v] = np.exp(-(D ** 2) / (2.0 * (R ** 2)))

    G_low_freq = fshift * mask_G_low
    img_G_low = np.abs(np.fft.ifft2(np.fft.ifftshift(G_low_freq)))
    return np.clip(img_G_low, 0, 255).astype(np.uint8)


def gaussian_high_pass(img, D0=30):
    """Auto-grayscale + 2D FFT, mask 1 - exp(-(D^2) / (2 * D0^2)), inverse FFT magnitude."""
    gray = ensure_gray(img)
    f = np.fft.fft2(gray)
    fshift = np.fft.fftshift(f)

    rows, cols = gray.shape
    crow, ccol = rows // 2, cols // 2
    R = max(1.0, float(D0))

    mask_G_low = np.zeros((rows, cols), dtype=np.float32)
    for u in range(rows):
        for v in range(cols):
            D = np.sqrt((u - crow) ** 2 + (v - ccol) ** 2)
            mask_G_low[u, v] = np.exp(-(D ** 2) / (2.0 * (R ** 2)))

    mask_G_high = 1.0 - mask_G_low
    G_high_freq = fshift * mask_G_high
    img_G_high = np.abs(np.fft.ifft2(np.fft.ifftshift(G_high_freq)))
    return np.clip(img_G_high, 0, 255).astype(np.uint8)


def butterworth_low_pass(img, D0=30, n=2):
    """Auto-grayscale + 2D FFT, transfer function H = 1 / (1 + (D / D0)^(2*n)), inverse FFT."""
    gray = ensure_gray(img)
    f = np.fft.fft2(gray)
    fshift = np.fft.fftshift(f)

    rows, cols = gray.shape
    crow, ccol = rows // 2, cols // 2
    d0 = max(1.0, float(D0))

    u = np.arange(rows) - crow
    v = np.arange(cols) - ccol
    U, V = np.meshgrid(u, v, indexing="ij")
    D = np.sqrt(U ** 2 + V ** 2)

    H = 1.0 / (1.0 + (D / d0) ** (2 * n))

    fshift_filtered = fshift * H
    img_back = np.abs(np.fft.ifft2(np.fft.ifftshift(fshift_filtered)))
    return np.clip(img_back, 0, 255).astype(np.uint8)


def butterworth_high_pass_sharpen(img, D0=30, n=2):
    """Auto-grayscale + 2D FFT Butterworth high-pass added back to gray and clipped to [0, 255]."""
    gray = ensure_gray(img)
    f = np.fft.fft2(gray)
    fshift = np.fft.fftshift(f)

    rows, cols = gray.shape
    crow, ccol = rows // 2, cols // 2
    d0 = max(1.0, float(D0))

    u = np.arange(rows) - crow
    v = np.arange(cols) - ccol
    U, V = np.meshgrid(u, v, indexing="ij")
    D = np.sqrt(U ** 2 + V ** 2)

    H = 1.0 / (1.0 + (d0 / (D + 1e-5)) ** (2 * n))

    fshift_filtered = fshift * H
    high_pass = np.abs(np.fft.ifft2(np.fft.ifftshift(fshift_filtered)))
    sharpened = gray.astype(np.float64) + high_pass
    return np.clip(sharpened, 0, 255).astype(np.uint8)


def edge_segmentation_hole_filling(img):
    """Sobel edge magnitude + thresholding + border BFS flood-fill (collections.deque)."""
    gray = ensure_gray(img).astype(float) / 255.0
    rows, cols = gray.shape

    Gx = np.array([
        [-1, 0, 1],
        [-2, 0, 2],
        [-1, 0, 1],
    ], dtype=float)
    Gy = np.array([
        [-1, -2, -1],
        [0, 0, 0],
        [1, 2, 1],
    ], dtype=float)

    gx = np.zeros((rows, cols), dtype=float)
    gy = np.zeros((rows, cols), dtype=float)
    for i in range(1, rows - 1):
        for j in range(1, cols - 1):
            region = gray[i - 1 : i + 2, j - 1 : j + 2]
            gx[i, j] = np.sum(region * Gx)
            gy[i, j] = np.sum(region * Gy)

    magnitude = np.sqrt(gx ** 2 + gy ** 2)
    threshold = 0.15
    edges = magnitude > threshold

    # Border BFS flood-fill to mark exterior background pixels
    visited = np.zeros((rows, cols), dtype=bool)
    queue = deque()

    for i in range(rows):
        for j in (0, cols - 1):
            if not edges[i, j] and not visited[i, j]:
                visited[i, j] = True
                queue.append((i, j))
    for j in range(cols):
        for i in (0, rows - 1):
            if not edges[i, j] and not visited[i, j]:
                visited[i, j] = True
                queue.append((i, j))

    while queue:
        ci, cj = queue.popleft()
        for di, dj in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ni, nj = ci + di, cj + dj
            if 0 <= ni < rows and 0 <= nj < cols:
                if not edges[ni, nj] and not visited[ni, nj]:
                    visited[ni, nj] = True
                    queue.append((ni, nj))

    # Any pixel not reachable from the border is either an edge or an enclosed hole
    filled = np.where(~visited, 255, 0).astype(np.uint8)
    return filled


def knn_color_segmentation(img, k=3):
    """Pure NumPy KNN color clustering matching section RGB prototypes with 3-color palette."""
    arr = np.asarray(img)
    if arr.ndim == 2:
        arr = np.stack([arr, arr, arr], axis=-1)
    else:
        arr = arr[:, :, :3]

    X_train = np.array([
        [255, 0, 0],
        [250, 10, 10],
        [0, 255, 0],
        [10, 250, 10],
        [0, 0, 255],
        [10, 10, 250],
    ], dtype=np.float32)

    y_train = np.array([0, 0, 1, 1, 2, 2], dtype=np.int32)

    k_val = max(1, min(int(k), len(X_train)))
    h, w, _ = arr.shape
    pixels = arr.reshape(-1, 3).astype(np.float32)

    # Euclidean distance from every pixel to each training prototype
    diffs = pixels[:, None, :] - X_train[None, :, :]
    dists = np.sqrt(np.sum(diffs ** 2, axis=2))

    nearest_idx = np.argsort(dists, axis=1)[:, :k_val]
    neighbor_labels = y_train[nearest_idx]

    # Majority vote across k neighbors (ties resolved by closest neighbor)
    counts = np.zeros((pixels.shape[0], 3), dtype=np.int32)
    for cls in range(3):
        counts[:, cls] = np.sum(neighbor_labels == cls, axis=1)

    max_count = counts.max(axis=1, keepdims=True)
    tied = counts == max_count
    num_tied = tied.sum(axis=1)
    predicted = np.argmax(counts, axis=1)
    tie_mask = num_tied > 1
    if np.any(tie_mask):
        predicted[tie_mask] = neighbor_labels[tie_mask, 0]

    palette = np.array([
        [239, 68, 68],    # Class 0: Red cluster
        [34, 197, 94],    # Class 1: Green cluster
        [56, 189, 248],   # Class 2: Blue cluster
    ], dtype=np.uint8)

    segmented = palette[predicted].reshape(h, w, 3)
    return segmented


def add_salt_and_pepper_noise(img, prob=0.05):
    """Add random salt (255) and pepper (0) impulse noise at prob/2 each."""
    arr = np.asarray(img).copy()
    p = max(0.0, min(float(prob), 0.5))
    rng = np.random.default_rng()
    rand_map = rng.random(arr.shape[:2])

    salt_mask = rand_map < (p / 2.0)
    pepper_mask = (rand_map >= (p / 2.0)) & (rand_map < p)

    if arr.ndim == 2:
        arr[salt_mask] = 255
        arr[pepper_mask] = 0
    else:
        arr[salt_mask, :] = 255
        arr[pepper_mask, :] = 0

    return arr.astype(np.uint8)
