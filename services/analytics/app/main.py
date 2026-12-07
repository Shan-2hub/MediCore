from datetime import datetime
from typing import Optional
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field, ConfigDict
from collections import defaultdict

app=FastAPI(title="MediCore Operational Analytics",version="1.0.0",description="Synthetic operational reporting only. No diagnosis or treatment advice.")

class AppointmentRecord(BaseModel):
    model_config=ConfigDict(extra="forbid")
    provider_id:str
    starts_at:datetime
    ends_at:datetime
    status:str
    wait_minutes:Optional[float]=Field(default=None,ge=0)
class LabRecord(BaseModel):
    model_config=ConfigDict(extra="forbid")
    ordered_at:datetime
    completed_at:Optional[datetime]=None
    status:str
class Dataset(BaseModel):
    appointments:list[AppointmentRecord]=Field(default_factory=list)
    labs:list[LabRecord]=Field(default_factory=list)
    synthetic_population_count:int=Field(ge=0,default=0)

@app.get("/health")
def health(): return {"status":"ok"}
@app.post("/reports/operations")
def operations(data:Dataset):
    utilization=defaultdict(float); wait=[]; durations=[]
    for a in data.appointments:
        if a.ends_at<=a.starts_at: raise HTTPException(422,"Appointment end must be after start")
        utilization[a.provider_id]+=(a.ends_at-a.starts_at).total_seconds()/60
        if a.wait_minutes is not None and a.status.upper() in {"CHECKED_IN","COMPLETED"}: wait.append(a.wait_minutes)
    for lab in data.labs:
        if lab.completed_at:
            if lab.completed_at<lab.ordered_at: raise HTTPException(422,"Lab completion cannot precede order")
            durations.append((lab.completed_at-lab.ordered_at).total_seconds()/3600)
    return {
      "appointment_utilization_minutes_by_provider":dict(utilization),
      "mean_wait_time_minutes":sum(wait)/len(wait) if wait else None,
      "mean_lab_turnaround_hours":sum(durations)/len(durations) if durations else None,
      "synthetic_population_count":data.synthetic_population_count,
      "notice":"Operational reporting only; this service does not generate diagnoses or treatment recommendations."
    }
