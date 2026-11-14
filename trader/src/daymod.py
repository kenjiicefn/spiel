# -*- coding: utf-8 -*-
"""Waehlt den Tag: Umgebungsvariable TAG (Standard 1) -> days/dNN.py, Ordner tag-NN/."""
import os, sys, importlib
sys.path.insert(0, os.path.dirname(__file__))
TAG = int(os.environ.get("TAG", "1"))
DAY = importlib.import_module("days.d%02d" % TAG)
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "tag-%02d" % TAG))
