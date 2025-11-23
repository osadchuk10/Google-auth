import express from "express";
import passport from "passport";
import GoogleStrategy from "passport-google-oauth20";
import Shopify from "shopify-api-node";
import dotenv from "dotenv";
import session from "express-session";

dotenv.config();


const app = express();

app.use(session({
  secret: 'fucking_briliant_secret_key_GPT_is_a_dickhead',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 } 
}));

app.use(passport.initialize());
app.use(passport.session());


passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((user, done) => done(null, user));
console.log('SHOP:', process.env.SHOPIFY_SHOP_NAME);
console.log('TOKEN:', process.env.SHOPIFY_API_PASSWORD);

const shopify = new Shopify({
  shopName: process.env.SHOPIFY_SHOP_NAME,
  accessToken: process.env.SHOPIFY_API_PASSWORD
});


passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: process.env.CALLBACK_URL
},
  async (accessToken, refreshToken, profile, done) => {

    return done(null, profile);
  }
));


app.get('/auth/google',
  passport.authenticate('google', { scope: ['profile', 'email'] }));



app.get('/auth/google/callback',
  passport.authenticate('google', { failureRedirect: '/' }),
  async (req, res) => {
    try {
      const email = req.user.emails[0].value;
      const firstName = req.user.name.givenName;
      const lastName = req.user.name.familyName;

      console.log(`Google Auth Success for: ${email}`);


      const customers = await shopify.customer.search({ query: `email:${email}` });

      let redirectUrl = `https://${process.env.SHOPIFY_SHOP_NAME}.myshopify.com`;

      if (customers.length === 0) {
   
        console.log('Creating new customer...');
        const newCustomer = await shopify.customer.create({
          email: email,
          first_name: firstName,
          last_name: lastName,
          verified_email: true,
          send_email_welcome: false
        });

      
        const activationUrl = await shopify.customer.accountActivationUrl(newCustomer.id);

        redirectUrl = activationUrl;
      } else {
     
        console.log('Customer exists. Redirecting to login...');

        redirectUrl = `https://${process.env.SHOPIFY_SHOP_NAME}.myshopify.com/account/login?email=${encodeURIComponent(email)}`;
      }

      res.redirect(redirectUrl);

    } catch (error) {
      console.error('Shopify Error:', error);
      res.status(500).send('Authentication error');
    }
  }
);


app.listen(process.env.PORT || 3000, () => {
  console.log(`Server running on port ${process.env.PORT || 3000}`);
});