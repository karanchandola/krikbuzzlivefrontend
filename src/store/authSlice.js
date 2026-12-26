import { createSlice } from '@reduxjs/toolkit'

const authSlice = createSlice({
  name: "auth",
  initialState: {
    isAuthenticated: false,
    user: null,
    authChecked: false,
  },
  reducers: {
    login: (state, action) => {
      state.user = action.payload || null
      state.isAuthenticated = Boolean(state.user)
      state.authChecked = true
    },
    logout: (state) => {
      state.isAuthenticated = false
      state.user = null
      state.authChecked = true
    },
    updateUser: (state, action) => {
      if (state.user) {
        state.user = { ...state.user, ...action.payload }
      }
    },
  },
})

export const { login, logout, updateUser } = authSlice.actions
export default authSlice.reducer
