const { json } = require("express");

const rolemiddleware = (...allowedRole) => {
    return (req , res , next ) =>{
        if(!req.user){
            return res.status(401).json({
                error:'Authentication required'
            });
        }

        if(!allowedRole.includes(req.user.role)){
            return res.status(403),json({
                message:'Access forbidden'
            })
        }
        next()
    }
}

module.exports = rolemiddleware