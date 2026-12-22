import {defineApp} from "@cap2ui5/cds-plugin";

defineApp("HELLO_FORM", class {
  name = "Mia";
  greeting = "";
  main(client) {
    if (client.check_on_event("GREET")) {
      this.greeting = `Hello ${this.name}!`;
    }
    if (client.check_on_navigated()) {
      client.view_display(`<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns="sap.m">
        <VBox>
          <Label text="Your name" labelFor="name"/>
          <Input id="name" value="${client._bind("name")}"/>
          <Button type="Emphasized" text="Say hello" press="${client._event("GREET")}"/>
          <Title text="${client._bind("greeting")}"/>
        </VBox>
      </mvc:View>`);
    }
  }
});
