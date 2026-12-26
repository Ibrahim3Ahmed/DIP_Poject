"""
PixelForge Lab — Flask Backend & /process JSON API
"""

import base64
import inspect
from io import BytesIO

from flask import Flask, jsonify, render_template, request
import numpy as np
from PIL import Image

import filters

app = Flask(__name__)

# Map each frontend goal key to (filters_function, parameter_key, default_value, caster)
GOAL_MAP = {
    "grayscale": (filters.to_grayscale, None, None, None),
    "threshold": (filters.thresholding, "T", 128, int),
    "brightness": (filters.brightness_adjustment, "bias", 40, int),
    "contrast_stretch": (filters.contrast_stretching, None, None, None),
    "hist_eq": (filters.histogram_equalization, None, None, None),
    "gamma": (filters.gamma_correction, "gamma", 1.5, float),
    "median": (filters.median_filter, "ksize", 3, int),
    "average": (filters.average_filter, "ksize", 3, int),
    "gaussian_lp": (filters.gaussian_low_pass, "D0", 30, float),
    "butterworth_lp": (filters.butterworth_low_pass, "D0", 30, float),
    "sobel": (filters.sobel_edge_detection, None, None, None),
    "laplacian": (filters.laplacian_edge_detection, None, None, None),
    "sharpen": (filters.butterworth_high_pass_sharpen, "D0", 30, float),
    "ideal_lp": (filters.ideal_low_pass, "D0", 30, float),
    "ideal_hp": (filters.ideal_high_pass, "D0", 30, float),
    "gaussian_hp": (filters.gaussian_high_pass, "D0", 30, float),
    "edge_seg": (filters.edge_segmentation_hole_filling, None, None, None),
    "knn_seg": (filters.knn_color_segmentation, "k", 3, int),
    "add_noise": (filters.add_salt_and_pepper_noise, "prob", 0.05, float),
}


def decode_base64_image(data_url: str) -> np.ndarray:
    """Decode a base64 image data URL into a NumPy uint8 array preserving 'L' or 'RGB'."""
    if "," in data_url:
        _, encoded = data_url.split(",", 1)
    else:
        encoded = data_url
    raw_bytes = base64.b64decode(encoded)
    pil_img = Image.open(BytesIO(raw_bytes))
    if pil_img.mode == "L":
        return np.array(pil_img, dtype=np.uint8)
    return np.array(pil_img.convert("RGB"), dtype=np.uint8)


def encode_png_data_url(arr: np.ndarray) -> str:
    """Encode a 2D ('L') or 3D ('RGB') uint8 NumPy array as a PNG base64 data URL."""
    arr_u8 = np.clip(arr, 0, 255).astype(np.uint8)
    mode = "L" if arr_u8.ndim == 2 else "RGB"
    pil_out = Image.fromarray(arr_u8, mode=mode)
    buf = BytesIO()
    pil_out.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/png;base64,{b64}"


@app.route("/", methods=["GET"])
def index():
    return render_template("index.html")


@app.route("/process", methods=["POST"])
def process_image():
    payload = request.get_json(silent=True) or {}
    image_data = payload.get("image")
    goal = payload.get("goal")
    param = payload.get("param")

    if not image_data:
        return jsonify({"error": "No image payload provided."}), 400
    if goal not in GOAL_MAP:
        return jsonify({"error": f"Unknown goal: {goal}"}), 400

    try:
        img_arr = decode_base64_image(image_data)
    except Exception as exc:
        return jsonify({"error": f"Failed to decode image: {exc}"}), 400

    func, param_name, default_val, caster = GOAL_MAP[goal]

    try:
        if param_name is None:
            result = func(img_arr)
        else:
            val = default_val if param is None else caster(param)
            result = func(img_arr, **{param_name: val})
    except Exception as exc:
        return jsonify({"error": f"Processing error in {func.__name__}: {exc}"}), 500

    h, w = result.shape[:2]
    data_url = encode_png_data_url(result)

    return jsonify({
        "image": data_url,
        "func_name": func.__name__,
        "code": inspect.getsource(func),
        "width": int(w),
        "height": int(h),
    })


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
