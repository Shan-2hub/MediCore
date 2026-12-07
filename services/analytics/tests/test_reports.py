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
