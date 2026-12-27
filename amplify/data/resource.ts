import { a, defineData, type ClientSchema } from "@aws-amplify/backend";
const schema = a.schema({
  Habit: a
    .model({
      name: a
        .string()
        .required()
        // GraphQL parses one escape layer before the resolver receives the regex.
        .validate((v) => v.minLength(1).maxLength(40).matches(".*\\\\S.*")),
      color: a
        .string()
        .required()
        .validate((v) => v.matches("^#[0-9a-fA-F]{6}$")),
      archived: a.boolean().required(),
    })
    .authorization((allow) => [allow.owner()]),
  Entry: a.customType({
    habitId: a.string().required(),
    note: a.string().required(),
  }),
  Day: a
    .model({
      date: a.date().required(),
      entries: a.ref("Entry").array().required(),
    })
    .identifier(["date"])
    .authorization((allow) => [allow.owner()]),
});
export type Schema = ClientSchema<typeof schema>;
export const data = defineData({
  schema,
  authorizationModes: { defaultAuthorizationMode: "userPool" },
});
