import importlib.util
import os
import sqlite3
import tempfile
import unittest
from pathlib import Path

MODULE_PATH = Path(__file__).with_name('pcfutbol_retro_db_builder_v5.py')
spec = importlib.util.spec_from_file_location('pcfutbol_v5', MODULE_PATH)
pcf = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pcf)


class BuilderV5Tests(unittest.TestCase):
    def test_age_is_not_invented(self):
        self.assertIsNone(pcf.calculate_age_in_year('', 1984))
        self.assertEqual(pcf.calculate_age_in_year('1960-08-01', 1984), 23)
        self.assertEqual(pcf.calculate_age_in_year('1960-06-30', 1984), 24)

    def test_unknown_age_does_not_create_age_claim(self):
        bio = pcf._natural_career_phrase(
            'es', 'Jugador', 'centrocampista', 'centrocampista',
            'Desconocida', 'Club', 1984, None, None
        )
        self.assertIn('edad no está documentada', bio)
        self.assertNotIn('25 años', bio)
        self.assertIn('no consta', bio)

    def test_unknown_age_is_flagged_in_game_attributes(self):
        player = {
            'name': 'Jugador de prueba', 'position_pcf': 'MED',
            'age_in_season': None, 'positions_list': []
        }
        attrs = pcf.compute_pcf_attributes({}, player, 0)
        self.assertEqual(attrs['career_phase'], 'EDAD_DESCONOCIDA')
        self.assertFalse(attrs['age_is_known'])
        self.assertTrue(attrs['attributes_are_estimates'])
        self.assertTrue(attrs['dorsal_is_estimate'])

    def test_sqlite_save_is_repeatable_and_replaces_season_squad(self):
        def bundle(player_ids):
            squad = []
            for i, qid in enumerate(player_ids):
                attrs = pcf.compute_pcf_attributes({}, {
                    'name': f'Jugador {qid}', 'position_pcf': 'MED',
                    'age_in_season': None, 'positions_list': []
                }, i)
                squad.append({
                    'player_qid': qid, 'name': f'Jugador {qid}', 'birth_date': None,
                    'age_in_season': None, 'retirement_year': None,
                    'retirement_year_is_estimate': False, 'nationality': 'Desconocida',
                    'position_pcf': 'MED', 'positions_list': [], 'photo_url': '',
                    'descriptions': {lang: '' for lang in pcf.CONFIG['target_languages']},
                    'pcf': attrs
                })
            return {
                'country': 'Italia', 'league_name': 'Serie A', 'season_label': '1984-85',
                'points_for_win': 2, 'currency': 'Liras', 'summary': '',
                'clubs': [{
                    'wikidata_qid': 'Q1', 'name': 'Club', 'badge_url': '',
                    'jersey_url': '', 'stadium': None, 'capacity': None,
                    'president': None, 'manager': None, 'prestige': 3,
                    'budget_millions': 960, 'squad': squad
                }]
            }

        with tempfile.TemporaryDirectory() as tmp:
            db = os.path.join(tmp, 'test.db')
            pcf.save_to_sqlite(db, bundle(['Q2', 'Q3']))
            pcf.save_to_sqlite(db, bundle(['Q2']))
            con = sqlite3.connect(db)
            count = con.execute('SELECT COUNT(*) FROM players_seasons').fetchone()[0]
            flags = con.execute(
                'SELECT dorsal_is_estimate, retirement_year_is_estimate, age_in_season FROM players_seasons'
            ).fetchone()
            con.close()
            self.assertEqual(count, 1)
            self.assertEqual(flags, (1, 0, None))


if __name__ == '__main__':
    unittest.main(verbosity=2)
