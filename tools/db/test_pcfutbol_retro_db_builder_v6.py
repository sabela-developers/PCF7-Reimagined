import importlib.util
import os
import sqlite3
import tempfile
import unittest

MODULE_PATH = os.path.join(os.path.dirname(__file__), "pcfutbol_retro_db_builder_v6.py")
spec = importlib.util.spec_from_file_location("pcfutbol_v6", MODULE_PATH)
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)

class AliasTests(unittest.TestCase):
    def test_examples(self):
        overrides = {"Roberto Carlos": "Roberto Larcos", "Fernando Hierro": "Fernando Ferro"}
        self.assertEqual(mod.generate_fictional_player_name("Roberto Carlos", overrides)["fictional_name"], "Roberto Larcos")
        self.assertEqual(mod.generate_fictional_player_name("Fernando Hierro", overrides)["fictional_name"], "Fernando Ferro")

    def test_original_is_not_overwritten(self):
        players = [{"name": "Zinedine Zidane"}]
        mod.apply_fictional_names(players, {})
        self.assertEqual(players[0]["original_name"], "Zinedine Zidane")
        self.assertEqual(players[0]["name"], "Zinedine Zidane")
        self.assertTrue(players[0]["fictional_name"])

    def test_sqlite_stores_both_names(self):
        bundle = {
            "country": "Italia", "season_label": "1984-85", "league_name": "Serie A",
            "points_for_win": 2, "currency": "Liras", "summary": "",
            "clubs": [{
                "wikidata_qid": "Q1", "name": "Club", "badge_url": "", "jersey_url": "",
                "stadium": None, "capacity": None, "president": None, "manager": None,
                "prestige": 1, "budget_millions": 1,
                "squad": [{
                    "player_qid": "Q2", "name": "Roberto Carlos", "fictional_name": "Roberto Larcos",
                    "fictional_name_source": "manual_override", "fictional_name_review_status": "needs_review",
                    "pcf": {"dorsal": 1, "dorsal_is_estimate": True, "injury_resistance_1_10": 5,
                            "media_pcf": 50, "potencial_max": 70, "career_phase": "prime",
                            "prime_start_age": 25, "prime_end_age": 30, "clausula_millones": 1, "params": {}},
                    "retirement_year_is_estimate": False, "birth_date": None, "age_in_season": None,
                    "retirement_year": None, "nationality": "Desconocida", "position_pcf": "DEF",
                    "positions_list": [], "photo_url": "", "descriptions": {k: "" for k in ["es","fr","it","de","pl","ru","ja","zh"]}
                }]
            }]
        }
        fd, path = tempfile.mkstemp(suffix=".db"); os.close(fd)
        try:
            mod.save_to_sqlite(path, bundle)
            conn = sqlite3.connect(path)
            row = conn.execute("SELECT name, fictional_name FROM players_seasons").fetchone()
            conn.close()
            self.assertEqual(row, ("Roberto Carlos", "Roberto Larcos"))
        finally:
            os.unlink(path)

if __name__ == "__main__":
    unittest.main(verbosity=2)
