from tests.conftest import make_token


async def first_habit(client, headers):
    return (await client.get("/habits", headers=headers)).json()[0]["id"]


async def test_default_habits_seeded(client, auth):
    resp = await client.get("/habits/today", headers=auth)
    assert resp.status_code == 200
    assert len(resp.json()) == 4


async def test_create_habit(client, auth):
    resp = await client.post("/habits", json={"name": "Cold Shower"}, headers=auth)
    assert resp.status_code == 201
    assert resp.json()["name"] == "Cold Shower"


async def test_complete_habit_works_without_a_task_queue(client, auth):
    habit_id = await first_habit(client, auth)
    assert (await client.post(f"/habits/{habit_id}/complete", headers=auth)).status_code == 201


async def test_double_complete_conflict(client, auth):
    habit_id = await first_habit(client, auth)
    await client.post(f"/habits/{habit_id}/complete", headers=auth)
    assert (await client.post(f"/habits/{habit_id}/complete", headers=auth)).status_code == 409


async def test_cannot_complete_someone_elses_habit(client, auth):
    habit_id = await first_habit(client, auth)
    other = {"Authorization": f"Bearer {make_token(email='other@example.com')}"}
    assert (await client.post(f"/habits/{habit_id}/complete", headers=other)).status_code == 404


async def test_habit_can_be_completed_on_different_days(db, client, auth, user_id):
    import uuid
    from datetime import date
    from app.services import habit_service

    habit_id = uuid.UUID(await first_habit(client, auth))
    await habit_service.complete_habit(db, user_id, habit_id, date(2026, 3, 1))
    await habit_service.complete_habit(db, user_id, habit_id, date(2026, 3, 2))


async def test_delete_habit_soft(client, auth):
    habit_id = await first_habit(client, auth)
    assert (await client.delete(f"/habits/{habit_id}", headers=auth)).status_code == 204
    assert len((await client.get("/habits", headers=auth)).json()) == 3


# ── Sync from the phone, which owns the habit list ───────────────────────────

def phone_habit(client_id, done, name="Read"):
    return {"client_id": client_id, "name": name, "icon": "📚", "done": done}


async def sync(client, auth, *habits):
    return await client.put("/habits/sync", json={"habits": list(habits)}, headers=auth)


async def test_sync_makes_phone_habits_count_towards_score(client, auth):
    resp = await sync(client, auth, phone_habit("a1", True), phone_habit("b2", False))
    assert resp.status_code == 200
    assert resp.json() == {"completed": 1, "total": 2}  # seeded defaults no longer counted
    day = list((await client.get("/progress/summary", headers=auth)).json()["discipline_tracker"].values())[0]
    assert (day["habits_completed"], day["habits_total"]) == (1, 2)


async def test_sync_is_repeatable_and_can_undo(client, auth):
    await sync(client, auth, phone_habit("a1", True))
    assert (await sync(client, auth, phone_habit("a1", True))).json() == {"completed": 1, "total": 1}
    assert (await sync(client, auth, phone_habit("a1", False))).json() == {"completed": 0, "total": 1}


async def test_sync_drops_habits_deleted_on_the_phone(client, auth):
    await sync(client, auth, phone_habit("a1", True), phone_habit("b2", True))
    assert (await sync(client, auth, phone_habit("b2", True))).json() == {"completed": 1, "total": 1}
