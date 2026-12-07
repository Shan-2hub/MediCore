from fastapi.testclient import TestClient
from app.main import app
client=TestClient(app)
def test_empty_report():
    r=client.post('/reports/operations',json={'appointments':[],'labs':[],'synthetic_population_count':0})
    assert r.status_code==200
    assert r.json()['synthetic_population_count']==0
def test_invalid_lab_timing_rejected():
    r=client.post('/reports/operations',json={'appointments':[],'labs':[{'ordered_at':'2026-01-02T00:00:00Z','completed_at':'2026-01-01T00:00:00Z','status':'COMPLETED'}]})
    assert r.status_code==422

def test_wait_time_uses_observed_values_not_zero_placeholder():
    r = client.post('/reports/operations', json={
        'appointments': [
            {'provider_id': 'p1', 'starts_at': '2026-01-01T09:00:00Z', 'ends_at': '2026-01-01T09:30:00Z', 'status': 'CHECKED_IN', 'wait_minutes': 12},
            {'provider_id': 'p1', 'starts_at': '2026-01-01T10:00:00Z', 'ends_at': '2026-01-01T10:30:00Z', 'status': 'COMPLETED', 'wait_minutes': 18}
        ],
        'labs': [],
        'synthetic_population_count': 2
    })
    assert r.status_code == 200
    assert r.json()['mean_wait_time_minutes'] == 15

def test_negative_wait_time_rejected():
    r = client.post('/reports/operations', json={
        'appointments': [
            {'provider_id': 'p1', 'starts_at': '2026-01-01T09:00:00Z', 'ends_at': '2026-01-01T09:30:00Z', 'status': 'CHECKED_IN', 'wait_minutes': -2}
        ],
        'labs': [],
        'synthetic_population_count': 1
    })
    assert r.status_code == 422
