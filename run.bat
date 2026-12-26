@echo off
py -c "import flask, numpy, PIL" 2>nul || (
    echo Installing required libraries...
    py -m pip install flask numpy pillow
)
echo Starting PixelForge Lab...
start http://127.0.0.1:5000
py app.py
pause
