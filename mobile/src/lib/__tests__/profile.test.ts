import { checkProfile, type ProfileDraft } from "../profile";

const draft: ProfileDraft = {
  displayName: " Ada ", age: "30", gender: "", occupation: " ", work_start_time: "9:00", work_end_time: "17:30",
  daily_focus_goal: "2",
};
const error = (change: Partial<ProfileDraft>) => {
  const result = checkProfile({ ...draft, ...change });
  return "error" in result ? result.error : null;
};

test("a good profile is tidied up for the server", () => {
  expect(checkProfile(draft)).toEqual({
    body: {
      display_name: "Ada", age: 30, gender: null, occupation: null, work_start_time: "09:00", work_end_time: "17:30",
      daily_focus_goal: 2,
    },
  });
});

test.each([
  [{ displayName: "  " }, /name/], [{ age: "12" }, /13/], [{ age: "121" }, /age/i], [{ age: "abc" }, /age/i],
  [{ work_start_time: "9" }, /09:00/], [{ work_end_time: "25:00" }, /09:00/],
  [{ daily_focus_goal: "0" }, /goal/], [{ daily_focus_goal: "25" }, /goal/],
])("says what is wrong with %p", (change, message) => {
  expect(error(change)).toMatch(message);
});

test("optional answers can be left empty", () => {
  expect(error({ age: "", daily_focus_goal: "", work_start_time: "", work_end_time: "" })).toBeNull();
});
