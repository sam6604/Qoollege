# Custom Tables

Better Auth allows you to customize the table names and column names for the core schema. You can also extend the core schema by adding additional fields to the **user** and **session** tables.

---

## Custom Table Names

You can customize the table names and column names for the core schema by using the `modelName` and `fields` properties in your auth config:

### Example (`auth.ts`)

```ts
export const auth = betterAuth({
  user: {
    modelName: "users",
    fields: {
      name: "full_name",
      email: "email_address",
    },
  },
  session: {
    modelName: "user_sessions",
    fields: {
      userId: "user_id",
    },
  },
});
```

````

> **Note:** Type inference in your code will still use the original field names (e.g., `user.name`, not `user.full_name`).

---

## Extending Core Schema

Better Auth provides a type-safe way to extend the user and session schemas. You can add custom fields to your auth config, and the CLI will automatically update the database schema. These additional fields will be properly inferred in functions like `useSession`, `signUp.email`, and other endpoints that work with user or session objects.

To add custom fields, use the `additionalFields` property in the `user` or `session` object of your auth config.

The `additionalFields` object uses field names as keys, with each value being a **FieldAttributes** object containing:

- **type**: The data type of the field (e.g., `"string"`, `"number"`, `"boolean"`).
- **required**: A boolean indicating if the field is mandatory.
- **defaultValue**: The default value for the field (note: this only applies in the JavaScript layer; in the database, the field will be optional).
- **input**: Determines whether a value can be provided when creating a new record (default: `true`). If there are additional fields, like `role`, that should not be provided by the user during signup, you can set this to `false`.

### Example: Extending the User Schema

```ts
import { betterAuth } from "better-auth";

export const auth = betterAuth({
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "user",
        input: false, // don't allow user to set role
      },
      lang: {
        type: "string",
        required: false,
        defaultValue: "en",
      },
    },
  },
});
```

Now you can access the additional fields in your application logic:

```ts
// On signup
const res = await auth.api.signUpEmail({
  email: "test@example.com",
  password: "password",
  name: "John Doe",
  lang: "fr",
});

// User object
res.user.role; // > "admin"
res.user.lang; // > "fr"
```

> See the TypeScript documentation for more information on how to infer additional fields on the client side.

---

## Mapping Social Provider Profiles

If you're using **social / OAuth providers**, you may want to provide `mapProfileToUser` to map the profile data to the user object. This allows you to populate additional fields from the provider's profile.

### Example: Mapping Profile to User

```ts
import { betterAuth } from "better-auth";

export const auth = betterAuth({
  socialProviders: {
    github: {
      clientId: "YOUR_GITHUB_CLIENT_ID",
      clientSecret: "YOUR_GITHUB_CLIENT_SECRET",
      mapProfileToUser: (profile) => {
        return {
          firstName: profile.name.split(" ")[0],
          lastName: profile.name.split(" ")[1],
        };
      },
    },
    google: {
      clientId: "YOUR_GOOGLE_CLIENT_ID",
      clientSecret: "YOUR_GOOGLE_CLIENT_SECRET",
      mapProfileToUser: (profile) => {
        return {
          firstName: profile.given_name,
          lastName: profile.family_name,
        };
      },
    },
  },
});
```

---

## ID Generation

By default, Better Auth will generate unique IDs for users, sessions, and other entities.

If you want to customize how IDs are generated, configure this in the `advanced.database.generateId` option in your auth config.

You can also disable ID generation by setting `advanced.database.generateId` to `false`. This assumes your database will generate the ID automatically.

### Example: Automatic Database IDs

```ts
import { betterAuth } from "better-auth";
import { db } from "./db";

export const auth = betterAuth({
  database: {
    db: db,
  },
  advanced: {
    database: {
      generateId: false,
    },
  },
});
```

---
````
