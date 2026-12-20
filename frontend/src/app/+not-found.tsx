import { Redirect } from 'expo-router';

/** An address that does not exist goes to the start; the guard in _layout.tsx takes a signed-in person Home. */
export default function NotFound() {
  return <Redirect href="/" />;
}
