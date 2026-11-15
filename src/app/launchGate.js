/** Start the expensive globe application only after its opening is entered. */
export function createLaunchGate(start) {
  if (typeof start !== 'function')
    throw new TypeError('A launch callback is required');

  let state = 'idle';
  let promise = null;

  return Object.freeze({
    get state() {
      return state;
    },
    start() {
      if (promise) return promise;
      state = 'starting';
      promise = Promise.resolve()
        .then(start)
        .then(
          (value) => {
            state = 'ready';
            return value;
          },
          (error) => {
            state = 'failed';
            throw error;
          },
        );
      return promise;
    },
  });
}
