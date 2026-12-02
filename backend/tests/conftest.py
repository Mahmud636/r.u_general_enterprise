# backend/tests/conftest.py
import os
import sys

# Ensure backend root is on sys.path so `from app import ...` works
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))