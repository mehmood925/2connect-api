export const RESPONSES = {
  signupSuccessResponse: {
    code: 201,
    message: 'success',
    result: {
      user: {
        id: '9bee8425-8acb-4c12-8631-9e609ef4c4fb',
        first_name: 'firstname',
        last_name: 'lastname',
        email: 'example9@example.com',
        is_email_verified: false,
        role: {
          id: '297169aa-6f0a-4668-9bed-ae3e545a1554',
          title: 'user',
        },
      },
      email_verification_code: '4303',
      expires_at: '2025-09-17T10:40:02.658Z',
    },
  },
  signupAccountALreadyExistsResponse: {
    code: 409,
    message: 'User with this email already exists',
    result: null,
  },
  verifyEmailCodeExpiredResponse: {
    code: 400,
    message: 'Invalid or expired code',
    result: null,
  },
  verifyEmailSuccessResponse: {
    code: 200,
    message: 'success',
    result: {
      user: {
        id: 'bdb334ca-6268-46ff-abbe-c50f85938efe',
        first_name: 'firstname',
        last_name: 'lastname',
        email: 'example5@example.com',
        is_email_verified: true,
        role: {
          id: '297169aa-6f0a-4668-9bed-ae3e545a1554',
          title: 'user',
        },
      },
      access_token:
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJiZGIzMzRjYS02MjY4LTQ2ZmYtYWJiZS1jNTBmODU5MzhlZmUiLCJlbWFpbCI6ImV4YW1wbGU1QGV4YW1wbGUuY29tIiwicm9sZSI6InVzZXIiLCJpYXQiOjE3NTgxMDUyMTUsImV4cCI6MTc1ODQ1MDgxNX0.BgSH2hWj04EG8iywTVod-xNNnQvFN1a28ljI6SyWC2w',
    },
  },
  resendVerificationCodeEmailAlreadyVerified: {
    code: 400,
    message: 'Email is already verified',
    result: null,
  },
  resendVerificationCodeSuccess: {
    code: 200,
    message: 'success',
    result: {
      email_verification_code: '7655',
      expires_at: '2025-09-16T10:51:13.506Z',
    },
  },
  signinIncorrectCredentials: {
    code: 400,
    message: 'Incorrect email or password!',
    result: null,
  },
  signinEmailNotVerifierd: {
    code: 200,
    message: 'success',
    result: {
      user: {
        id: 'bdb334ca-6268-46ff-abbe-c50f85938efe',
        first_name: 'firstname',
        last_name: 'lastname',
        email: 'example5@example.com',
        is_email_verified: false,
        role: {
          id: '297169aa-6f0a-4668-9bed-ae3e545a1554',
          title: 'user',
        },
      },
      email_verification_code: '4324',
      expires_at: '2025-09-17T10:34:00.193Z',
      access_token: null,
    },
  },
  signinSuccess: {
    code: 200,
    message: 'success',
    result: {
      user: {
        id: '0fbfab45-3bd2-409d-981a-165e6a3f8aec',
        first_name: 'firstname',
        last_name: 'lastname',
        email: 'example15@example.com',
        is_email_verified: true,
        role: {
          id: '0c14adb3-164e-4677-a136-aa2940d3c090',
          title: 'user',
        },
      },
      access_token:
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwZmJmYWI0NS0zYmQyLTQwOWQtOTgxYS0xNjVlNmEzZjhhZWMiLCJlbWFpbCI6ImV4YW1wbGUxNUBleGFtcGxlLmNvbSIsInJvbGUiOiJ1c2VyIiwiaWF0IjoxNzU4MDIwNTg5LCJleHAiOjE3NTgzNjYxODl9.nwPejkpUzz2VM7CRU8hYn4O1IQSpoVasBBLDhzXDQ7s',
    },
  },
  googleSigninSuccess: {
    code: 200,
    message: 'success',
    result: {
      user: {
        id: 'bd3403e9-ea67-4d70-8545-8d784a03cddb',
        email: 'example1@example.com',
        role: {
          id: '0222d051-ba18-4550-96bf-32c6423c4706',
          title: 'user',
        },
      },
      access_token:
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJiZDM0MDNlOS1lYTY3LTRkNzAtODU0NS04ZDc4NGEwM2NkZGIiLCJlbWFpbCI6ImV4YW1wbGUxQGV4YW1wbGUuY29tIiwicm9sZSI6InVzZXIiLCJpYXQiOjE3NTgwMjM5NTgsImV4cCI6MTc1ODM2OTU1OH0.uq9taYPlLhZ-1C5IRRa6d-16tdmLt1undy1XRKTgnwM',
    },
  },
  forgotPassworduccess: {
    code: 200,
    message: 'success',
    result: {
      password_reset_code: '3758',
      expires_at: '2025-09-16T12:11:14.214Z',
    },
  },
  verifyResetPasswordCodeFailure: {
    code: 400,
    message: 'Invalid or expired code',
    result: null,
  },
  verifyResetPasswordCodeSuccess: {
    code: 200,
    message: 'success',
    result: {
      reset_password_token:
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhZmYyNTMzNi1mYTMzLTRhNmYtOGQxMy1lM2QwZWNmMjIzNDciLCJraW5kIjoicmVzZXRfcGFzc3dvcmQiLCJpYXQiOjE3NTgxOTQyNzUsImV4cCI6MTc1ODE5NDU3NSwiYXVkIjoicGFzc3dvcmQtcmVzZXQiLCJpc3MiOiJyZWNpcHJvY2l0eS1hdXRoIn0.TznrLfnt1UtSapUs7lnYwHOZTNeiJPXrVv9GMhEWoQ8',
    },
  },
  resetPasswordSuccess: {
    code: 200,
    message: 'success',
    result: true,
  },
  updatePasswordIncorrectCreds: {
    code: 400,
    message: 'Incorrect password!',
    result: null,
  },
  updatePasswordSuccess: {
    code: 200,
    message: 'success',
    result: true,
  },
  logoutSuccess: {
    code: 200,
    message: 'success',
    result: true,
  },
  myProfileSuccess: {
    code: 200,
    message: 'success',
    result: {
      id: 'ea520469-be47-48dd-9718-5ae43d5a39bf',
      role_id: '9f942206-03df-42fb-96c8-c83ca00cc2dd',
      provider: 'password',
      first_name: 'firstname',
      last_name: 'lastname',
      email: 'example1@example.com',
      gender: null,
      age: null,
      date_of_birth: null,
      is_email_verified: true,
      email_notifications: true,
      timezone: null,
      onboarding_status: 'not_started',
      is_active: true,
      allow_matching: true,
      last_login_at: '2025-09-19T08:50:17.434Z',
      created_at: '2025-09-18T12:13:06.361Z',
      updated_at: '2025-09-19T08:50:17.435Z',
      deleted_at: null,
      role: {
        id: '9f942206-03df-42fb-96c8-c83ca00cc2dd',
        title: 'user',
      },
    },
  },
} as const;