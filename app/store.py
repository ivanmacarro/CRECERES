import sqlite3
from datetime import timezone
from .models import Slot

def add_slot(slot: Slot, db="creceres.db"):
    start = slot.start.astimezone(timezone.utc).isoformat()
    end = slot.end.astimezone(timezone.utc).isoformat()
    with sqlite3.connect(db) as con:
        con.execute("CREATE TABLE IF NOT EXISTS slots(company TEXT, topic TEXT, speaker TEXT, start TEXT, end TEXT)")
        con.execute("BEGIN IMMEDIATE")
        conflict = con.execute("SELECT 1 FROM slots WHERE speaker=? AND start<? AND end>?", (slot.speaker.strip().casefold(),end,start)).fetchone()
        repeated = con.execute("SELECT 1 FROM slots WHERE company=? AND topic=?", (slot.company.strip().casefold(),slot.topic.strip().casefold())).fetchone()
        if conflict:
            return {"saved":False,"conflict":True,"repeated_topic":bool(repeated)}
        con.execute("INSERT INTO slots VALUES(?,?,?,?,?)",(slot.company.strip().casefold(),slot.topic.strip().casefold(),slot.speaker.strip().casefold(),start,end))
        return {"saved":True,"conflict":False,"repeated_topic":bool(repeated)}
