"""
remove_country.py - the English-class version leaves one country out of every table.

Run after the data pipelines (clean_arab_barometer.py, clean_arab_barometer_w9.py, pressures_w9.py):
    python data-pipeline/remove_country.py --country Palestine
    python data-pipeline/embed_data.py
Every CSV under data/ that has a `country` column loses that country's rows. Nothing else changes: the other
countries' numbers are computed within each country, so they are identical with or without it.
"""
import argparse
import glob
import os

import pandas as pd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

ap = argparse.ArgumentParser()
ap.add_argument("--country", required=True)
a = ap.parse_args()
for path in sorted(glob.glob(os.path.join(ROOT, "data", "**", "*.csv"), recursive=True)):
    df = pd.read_csv(path, dtype=str, keep_default_na=False)
    if "country" not in df.columns:
        continue
    kept = df[df["country"] != a.country]
    if len(kept) != len(df):
        kept.to_csv(path, index=False)
        print(f"{os.path.relpath(path, ROOT)}: removed {len(df) - len(kept)} rows")
