"""
PyInstaller로 단일 실행 파일(dist/컬리후기분석기.exe)을 만든다.

    python build_exe.py
"""
import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
os.chdir(HERE)


def make_ico(path: Path) -> None:
    os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
    from PyQt6.QtGui import QGuiApplication
    app = QGuiApplication.instance() or QGuiApplication(sys.argv)  # noqa: F841
    from kurly_review_app import make_icon_pixmap
    if not make_icon_pixmap(256).save(str(path), "ICO"):
        raise RuntimeError("아이콘 저장 실패")


def main():
    ico = HERE / "app.ico"
    make_ico(ico)

    import PyInstaller.__main__
    excludes = [
        "tkinter", "IPython", "jupyter", "notebook", "PyQt5", "PySide2", "PySide6",
        "scipy", "sklearn", "torch", "tensorflow", "pytest", "sphinx",
    ]
    args = [
        "kurly_review_app.py",
        "--name=컬리후기분석기",
        "--onefile",
        "--windowed",
        "--noconfirm",
        "--clean",
        f"--icon={ico}",
    ]
    args += [f"--exclude-module={m}" for m in excludes]
    PyInstaller.__main__.run(args)
    exe = HERE / "dist" / "컬리후기분석기.exe"
    print(f"\n완료: {exe} ({exe.stat().st_size / 1024 / 1024:.1f} MB)")


if __name__ == "__main__":
    main()
